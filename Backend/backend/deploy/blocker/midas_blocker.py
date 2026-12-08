#!/usr/bin/env python3
"""
MIDAS SIEM - Iteración 2: Agente de bloqueo real en el host con nftables (midas-blocker).
- Corre sin puertos de escucha bajo un usuario dedicado con CAP_NET_ADMIN.
- Nunca ejecuta `flush ruleset`; gestiona únicamente su tabla `inet midas`.
- Solo bloquea tráfico entrante en puertos HTTP/HTTPS (80, 443); jamás toca SSH (22).
- Doble validación local de Allowlist, IPs privadas, Cloudflare y MIDAS_SELF_IPS.
- Kill switch: MIDAS_BLOCKER_ENABLED=false o `--dry-run`.
"""

import argparse
import ipaddress
import os
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from typing import List, Set, Tuple

import psycopg

CLOUDFLARE_IPV4_CIDRS = [
    "173.245.48.0/20",
    "103.21.244.0/22",
    "103.22.200.0/22",
    "103.31.4.0/22",
    "141.101.64.0/18",
    "108.162.192.0/18",
    "190.93.240.0/20",
    "188.114.96.0/20",
    "197.234.240.0/22",
    "198.41.128.0/17",
    "162.158.0.0/15",
    "104.16.0.0/13",
    "104.24.0.0/14",
    "172.64.0.0/13",
    "131.0.72.0/22",
]

NFT_BIN = "/usr/sbin/nft"

NFT_INIT_SCRIPT = """
table inet midas {
    set midas_block_v4 {
        type ipv4_addr
        flags interval, timeout
        auto-merge
    }
    set midas_block_v6 {
        type ipv6_addr
        flags interval, timeout
        auto-merge
    }
    chain input {
        type filter hook input priority -10; policy accept;
        tcp dport { 80, 443 } ip saddr @midas_block_v4 counter drop
        tcp dport { 80, 443 } ip6 saddr @midas_block_v6 counter drop
    }
}
"""


def run_nft(script: str, dry_run: bool = False) -> bool:
    if dry_run:
        print(f"[midas-blocker][DRY-RUN] nft -f -:\n{script.strip()}", flush=True)
        return True
    try:
        res = subprocess.run(
            [NFT_BIN, "-f", "-"],
            input=script.encode("utf-8"),
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=5,
            check=False,
        )
        if res.returncode != 0:
            err = res.stderr.decode("utf-8", errors="replace").strip()
            # Ignorar error al borrar elemento que ya expiró en el kernel
            if "No such file or directory" not in err and "does not exist" not in err:
                print(f"[midas-blocker] Aviso nft: {err}", flush=True)
            return False
        return True
    except Exception as exc:
        print(f"[midas-blocker] Error ejecutando nft: {exc}", flush=True)
        return False


def ensure_nft_table(dry_run: bool = False) -> None:
    run_nft(NFT_INIT_SCRIPT, dry_run=dry_run)


def parse_network(val: str):
    return ipaddress.ip_network(val.strip(), strict=False)


def is_ip_protected_locally(
    target_str: str, allowlist_entries: List[str], self_ips_env: str
) -> Tuple[bool, str]:
    try:
        net = parse_network(target_str)
    except ValueError:
        return True, f"Formato IP/CIDR inválido: {target_str}"

    # 1. Prohibir redes amplias (< /24 en IPv4 o < /64 en IPv6)
    if isinstance(net, ipaddress.IPv4Network) and net.prefixlen < 24:
        return True, f"Prefijo IPv4 demasiado amplio ({net.prefixlen} < 24)"
    if isinstance(net, ipaddress.IPv6Network) and net.prefixlen < 64:
        return True, f"Prefijo IPv6 demasiado amplio ({net.prefixlen} < 64)"

    # 2. Prohibir loopback, privadas, link-local, multicast o no especificadas
    if (
        net.is_loopback
        or net.is_private
        or net.is_link_local
        or net.is_multicast
        or net.is_unspecified
    ):
        return True, "Dirección privada, loopback o reservada"

    # 3. Prohibir IPs propias del VPS y administración (MIDAS_SELF_IPS)
    self_ips = [s.strip() for s in self_ips_env.split(",") if s.strip()]
    for sip in self_ips:
        try:
            snet = parse_network(sip)
            if net.overlaps(snet):
                return True, f"Coincide con MIDAS_SELF_IPS ({sip})"
        except ValueError:
            continue

    # 4. Prohibir rangos de Cloudflare
    for cf_cidr in CLOUDFLARE_IPV4_CIDRS:
        cf_net = parse_network(cf_cidr)
        if net.version == cf_net.version and net.overlaps(cf_net):
            return True, f"Pertenece a proxy Cloudflare ({cf_cidr})"

    # 5. Prohibir entradas de la colección allowlist
    for entry in allowlist_entries:
        try:
            anet = parse_network(entry)
            if net.version == anet.version and net.overlaps(anet):
                return True, f"Protegida en allowlist ({entry})"
        except ValueError:
            continue

    return False, ""


def nft_set_name(target_str: str) -> str:
    net = parse_network(target_str)
    return "midas_block_v6" if net.version == 6 else "midas_block_v4"


def add_to_nft(ip_str: str, timeout_secs: int, dry_run: bool = False) -> bool:
    t_secs = max(10, min(86400, int(timeout_secs)))
    sname = nft_set_name(ip_str)
    cmd = f"add element inet midas {sname} {{ {ip_str} timeout {t_secs}s }}\n"
    return run_nft(cmd, dry_run=dry_run)


def delete_from_nft(ip_str: str, dry_run: bool = False) -> None:
    try:
        sname = nft_set_name(ip_str)
    except ValueError:
        return
    cmd = f"delete element inet midas {sname} {{ {ip_str} }}\n"
    run_nft(cmd, dry_run=dry_run)


def reconcile_and_sync(
    db_uri: str, self_ips_env: str, dry_run: bool = False, is_startup: bool = False
) -> None:
    now_utc = datetime.now(timezone.utc)
    applied_in_memory: Set[str] = set()

    with psycopg.connect(db_uri, connect_timeout=5) as conn:
        with conn.cursor() as cur:
            # 1. Leer allowlist activa
            cur.execute('SELECT "ip" FROM "allowlist" WHERE "active" = true')
            allowlist_ips = [str(r[0]).strip() for r in cur.fetchall() if r[0]]

            # 2. Marcar como expirados los bloqueos cuyo expires_at ya venció
            cur.execute(
                """
                SELECT "id"::text, "ip"
                FROM "blocks"
                WHERE "status" IN ('aprobado', 'aplicado')
                  AND "expires_at" IS NOT NULL
                  AND "expires_at" <= NOW()
                """
            )
            expired_rows = cur.fetchall()
            for blk_id, blk_ip in expired_rows:
                delete_from_nft(str(blk_ip), dry_run=dry_run)
                cur.execute(
                    """
                    UPDATE "blocks"
                    SET "status" = 'expirado', "updated_at" = NOW()
                    WHERE "id" = %s::uuid
                    """,
                    (blk_id,),
                )
                print(f"[midas-blocker] Bloqueo expirado retirado: {blk_ip}", flush=True)

            # 3. Retirar de nftables cualquier IP cuyo estado sea revertido/rechazado recientemente
            cur.execute(
                """
                SELECT DISTINCT "ip"
                FROM "blocks"
                WHERE "status" IN ('revertido', 'rechazado')
                  AND "updated_at" >= NOW() - INTERVAL '2 minutes'
                """
            )
            for (rev_ip,) in cur.fetchall():
                delete_from_nft(str(rev_ip), dry_run=dry_run)

            # 4. Al iniciar, re-sincronizar los que ya estaban en 'aplicado' y siguen vigentes
            if is_startup:
                cur.execute(
                    """
                    SELECT "id"::text, "ip", "ttl_minutes", "expires_at"
                    FROM "blocks"
                    WHERE "status" = 'aplicado'
                      AND ("expires_at" IS NULL OR "expires_at" > NOW())
                    """
                )
                for blk_id, blk_ip, ttl_min, exp_at in cur.fetchall():
                    ip_s = str(blk_ip).strip()
                    prot, reason = is_ip_protected_locally(ip_s, allowlist_ips, self_ips_env)
                    if prot:
                        print(
                            f"[midas-blocker] Omitiendo IP protegida en reconciliación ({ip_s}): {reason}",
                            flush=True,
                        )
                        continue
                    rem_secs = (
                        int((exp_at - now_utc).total_seconds())
                        if exp_at
                        else int((ttl_min or 60) * 60)
                    )
                    if rem_secs > 5:
                        add_to_nft(ip_s, rem_secs, dry_run=dry_run)
                        applied_in_memory.add(ip_s)

            # 5. Procesar bloqueos en estado 'aprobado' -> aplicar en nftables y cambiar a 'aplicado'
            cur.execute(
                """
                SELECT "id"::text, "ip", "ttl_minutes", "expires_at", "detection_id"::text
                FROM "blocks"
                WHERE "status" = 'aprobado'
                ORDER BY "created_at" ASC
                LIMIT 50
                """
            )
            approved_rows = cur.fetchall()

            for blk_id, blk_ip, ttl_min, exp_at, det_id in approved_rows:
                ip_s = str(blk_ip).strip()
                prot, reason = is_ip_protected_locally(ip_s, allowlist_ips, self_ips_env)
                if prot:
                    cur.execute(
                        """
                        UPDATE "blocks"
                        SET "status" = 'rechazado',
                            "reason" = "reason" || ' [Rechazado por midas-blocker: ' || %s || ']',
                            "updated_at" = NOW()
                        WHERE "id" = %s::uuid
                        """,
                        (reason, blk_id),
                    )
                    print(
                        f"[midas-blocker] PROTECCIÓN ACTIVADA: Bloqueo rechazado para {ip_s} ({reason})",
                        flush=True,
                    )
                    continue

                ttl_seconds = (
                    int((exp_at - now_utc).total_seconds())
                    if exp_at and exp_at > now_utc
                    else int((ttl_min or 60) * 60)
                )
                ok = add_to_nft(ip_s, ttl_seconds, dry_run=dry_run)
                if ok or dry_run:
                    cur.execute(
                        """
                        UPDATE "blocks"
                        SET
                          "status" = 'aplicado',
                          "applied_at" = NOW(),
                          "expires_at" = COALESCE("expires_at", NOW() + (%s || ' seconds')::interval),
                          "updated_at" = NOW()
                        WHERE "id" = %s::uuid
                        """,
                        (str(ttl_seconds), blk_id),
                    )
                    cur.execute(
                        """
                        INSERT INTO "soc_actions" (
                          "id", "detection_id", "block_id", "action", "message", "created_at", "updated_at"
                        ) VALUES (
                          %s::uuid, %s::uuid, %s::uuid,
                          'Bloqueo aprobado'::"enum_soc_actions_action",
                          %s, NOW(), NOW()
                        )
                        """,
                        (
                            str(uuid.uuid4()),
                            det_id,
                            blk_id,
                            f"[NFTABLES APLICADO] Regla DROP activa en inet midas para {ip_s} (timeout {ttl_seconds}s).",
                        ),
                    )
                    print(
                        f"[midas-blocker] Regla DROP aplicada en nftables: {ip_s} (TTL {ttl_seconds}s)",
                        flush=True,
                    )

        conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="MIDAS SIEM Host Firewall Blocker (nftables)")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Simula los comandos nft sin alterar el kernel",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Ejecuta un solo ciclo de reconciliación y termina",
    )
    args = parser.parse_args()

    enabled = os.environ.get("MIDAS_BLOCKER_ENABLED", "true").lower() not in (
        "false",
        "0",
        "no",
    )
    if not enabled:
        print(
            "[midas-blocker] Kill switch activo (MIDAS_BLOCKER_ENABLED=false). Saliendo sin aplicar reglas.",
            flush=True,
        )
        sys.exit(0)

    db_uri = os.environ.get("DATABASE_URI", "").strip()
    if not db_uri:
        print("[midas-blocker] ERROR: Falta DATABASE_URI en el entorno.", flush=True)
        sys.exit(1)

    self_ips_env = os.environ.get("MIDAS_SELF_IPS", "148.113.247.81,127.0.0.1")

    print(
        f"[midas-blocker] Iniciando agente (dry_run={args.dry_run}) · MIDAS_SELF_IPS={self_ips_env}",
        flush=True,
    )
    ensure_nft_table(dry_run=args.dry_run)

    first = True
    while True:
        try:
            reconcile_and_sync(
                db_uri=db_uri,
                self_ips_env=self_ips_env,
                dry_run=args.dry_run,
                is_startup=first,
            )
            first = False
        except Exception as exc:
            print(f"[midas-blocker] Error en ciclo: {exc}", flush=True)

        if args.once:
            break
        time.sleep(5)


if __name__ == "__main__":
    main()
