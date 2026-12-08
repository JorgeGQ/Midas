import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DO $$ BEGIN
      CREATE TYPE "public"."enum_telemetry_severity" AS ENUM('normal', 'alerta', 'critico');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;

    ALTER TABLE "telemetry" ALTER COLUMN "method" SET DATA TYPE text;
    DROP TYPE IF EXISTS "public"."enum_telemetry_method";
    CREATE TYPE "public"."enum_telemetry_method" AS ENUM('GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS', 'WS', 'OTHER');
    ALTER TABLE "telemetry" ALTER COLUMN "method" SET DATA TYPE "public"."enum_telemetry_method" USING "method"::"public"."enum_telemetry_method";

    ALTER TABLE "systems" ADD COLUMN IF NOT EXISTS "last_seen" timestamp(3) with time zone;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "timestamp" timestamp(3) with time zone DEFAULT now() NOT NULL;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "host" varchar;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "bytes" numeric DEFAULT 0;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "request_time" numeric DEFAULT 0;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "user_agent" varchar;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "referer" varchar;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "rule_hits" jsonb;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "ml_score" numeric;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "final_score" numeric;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "severity" "enum_telemetry_severity" DEFAULT 'normal';
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "explanation" varchar;
    ALTER TABLE "telemetry" ADD COLUMN IF NOT EXISTS "processed" boolean DEFAULT false;

    CREATE INDEX IF NOT EXISTS "telemetry_event_number_idx" ON "telemetry" USING btree ("event_number");
    CREATE INDEX IF NOT EXISTS "telemetry_timestamp_idx" ON "telemetry" USING btree ("timestamp");
    CREATE INDEX IF NOT EXISTS "telemetry_host_idx" ON "telemetry" USING btree ("host");
    CREATE INDEX IF NOT EXISTS "telemetry_ip_idx" ON "telemetry" USING btree ("ip");
    CREATE INDEX IF NOT EXISTS "telemetry_severity_idx" ON "telemetry" USING btree ("severity");
    CREATE INDEX IF NOT EXISTS "telemetry_processed_idx" ON "telemetry" USING btree ("processed");
    CREATE INDEX IF NOT EXISTS "system_timestamp_idx" ON "telemetry" USING btree ("system_id","timestamp");
    CREATE INDEX IF NOT EXISTS "ip_timestamp_idx" ON "telemetry" USING btree ("ip","timestamp");
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "telemetry" ALTER COLUMN "method" SET DATA TYPE text;
    DROP TYPE IF EXISTS "public"."enum_telemetry_method";
    CREATE TYPE "public"."enum_telemetry_method" AS ENUM('POST', 'GET', 'WS');
    ALTER TABLE "telemetry" ALTER COLUMN "method" SET DATA TYPE "public"."enum_telemetry_method" USING "method"::"public"."enum_telemetry_method";
    DROP INDEX IF EXISTS "telemetry_event_number_idx";
    DROP INDEX IF EXISTS "telemetry_timestamp_idx";
    DROP INDEX IF EXISTS "telemetry_host_idx";
    DROP INDEX IF EXISTS "telemetry_ip_idx";
    DROP INDEX IF EXISTS "telemetry_severity_idx";
    DROP INDEX IF EXISTS "telemetry_processed_idx";
    DROP INDEX IF EXISTS "system_timestamp_idx";
    DROP INDEX IF EXISTS "ip_timestamp_idx";
    ALTER TABLE "systems" DROP COLUMN IF EXISTS "last_seen";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "timestamp";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "host";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "bytes";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "request_time";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "user_agent";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "referer";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "rule_hits";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "ml_score";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "final_score";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "severity";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "explanation";
    ALTER TABLE "telemetry" DROP COLUMN IF EXISTS "processed";
    DROP TYPE IF EXISTS "public"."enum_telemetry_severity";
  `)
}
