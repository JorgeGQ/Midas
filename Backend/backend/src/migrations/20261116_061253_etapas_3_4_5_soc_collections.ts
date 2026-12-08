import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_detections_source" AS ENUM('rule', 'ml', 'both');
  CREATE TYPE "public"."enum_detections_severity" AS ENUM('normal', 'alerta', 'critico');
  CREATE TYPE "public"."enum_detections_status" AS ENUM('abierta', 'reconocida', 'falso_positivo', 'cerrada');
  CREATE TYPE "public"."enum_blocks_status" AS ENUM('propuesto', 'aprobado', 'aplicado', 'expirado', 'revertido', 'rechazado', 'error');
  CREATE TYPE "public"."enum_notifications_channel" AS ENUM('email', 'slack');
  CREATE TYPE "public"."enum_notifications_status" AS ENUM('sent', 'error', 'skipped');
  ALTER TYPE "public"."enum_soc_actions_action" ADD VALUE 'Bloqueo aprobado' BEFORE 'Reenvío solicitado';
  ALTER TYPE "public"."enum_soc_actions_action" ADD VALUE 'Bloqueo rechazado' BEFORE 'Reenvío solicitado';
  ALTER TYPE "public"."enum_soc_actions_action" ADD VALUE 'Bloqueo revertido' BEFORE 'Reenvío solicitado';
  CREATE TABLE "allowlist" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"ip" varchar NOT NULL,
  	"reason" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "detections" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"system_id" uuid NOT NULL,
  	"ip" varchar NOT NULL,
  	"window_start" timestamp(3) with time zone NOT NULL,
  	"window_end" timestamp(3) with time zone NOT NULL,
  	"source" "enum_detections_source" DEFAULT 'rule' NOT NULL,
  	"rule_ids" jsonb,
  	"ml_score" numeric,
  	"final_score" numeric NOT NULL,
  	"severity" "enum_detections_severity" DEFAULT 'alerta' NOT NULL,
  	"explanation" varchar NOT NULL,
  	"event_count" numeric DEFAULT 1 NOT NULL,
  	"status" "enum_detections_status" DEFAULT 'abierta' NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "blocks" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"ip" varchar NOT NULL,
  	"system_id" uuid,
  	"detection_id" uuid,
  	"reason" varchar NOT NULL,
  	"ttl_minutes" numeric DEFAULT 60 NOT NULL,
  	"expires_at" timestamp(3) with time zone,
  	"status" "enum_blocks_status" DEFAULT 'propuesto' NOT NULL,
  	"requested_by" varchar NOT NULL,
  	"approved_by" varchar,
  	"applied_at" timestamp(3) with time zone,
  	"auto" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "notifications" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"detection_id" uuid,
  	"system_id" uuid,
  	"ip" varchar,
  	"recipient" varchar NOT NULL,
  	"channel" "enum_notifications_channel" DEFAULT 'email' NOT NULL,
  	"status" "enum_notifications_status" DEFAULT 'sent' NOT NULL,
  	"subject" varchar NOT NULL,
  	"error" varchar,
  	"sent_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "ml_models" (
  	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  	"version" varchar NOT NULL,
  	"trained_at" timestamp(3) with time zone NOT NULL,
  	"sample_count" numeric NOT NULL,
  	"features" jsonb,
  	"metrics" jsonb,
  	"active" boolean DEFAULT true,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "soc_actions" ALTER COLUMN "event_id" DROP NOT NULL;
  ALTER TABLE "soc_actions" ADD COLUMN "detection_id" uuid;
  ALTER TABLE "soc_actions" ADD COLUMN "block_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "allowlist_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "detections_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "blocks_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "notifications_id" uuid;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "ml_models_id" uuid;
  ALTER TABLE "detections" ADD CONSTRAINT "detections_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blocks" ADD CONSTRAINT "blocks_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "blocks" ADD CONSTRAINT "blocks_detection_id_detections_id_fk" FOREIGN KEY ("detection_id") REFERENCES "public"."detections"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_detection_id_detections_id_fk" FOREIGN KEY ("detection_id") REFERENCES "public"."detections"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "notifications" ADD CONSTRAINT "notifications_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "allowlist_ip_idx" ON "allowlist" USING btree ("ip");
  CREATE INDEX "allowlist_active_idx" ON "allowlist" USING btree ("active");
  CREATE INDEX "allowlist_updated_at_idx" ON "allowlist" USING btree ("updated_at");
  CREATE INDEX "allowlist_created_at_idx" ON "allowlist" USING btree ("created_at");
  CREATE INDEX "detections_system_idx" ON "detections" USING btree ("system_id");
  CREATE INDEX "detections_ip_idx" ON "detections" USING btree ("ip");
  CREATE INDEX "detections_window_start_idx" ON "detections" USING btree ("window_start");
  CREATE INDEX "detections_source_idx" ON "detections" USING btree ("source");
  CREATE INDEX "detections_final_score_idx" ON "detections" USING btree ("final_score");
  CREATE INDEX "detections_severity_idx" ON "detections" USING btree ("severity");
  CREATE INDEX "detections_status_idx" ON "detections" USING btree ("status");
  CREATE INDEX "detections_updated_at_idx" ON "detections" USING btree ("updated_at");
  CREATE INDEX "detections_created_at_idx" ON "detections" USING btree ("created_at");
  CREATE INDEX "system_windowStart_idx" ON "detections" USING btree ("system_id","window_start");
  CREATE INDEX "ip_system_idx" ON "detections" USING btree ("ip","system_id");
  CREATE INDEX "blocks_ip_idx" ON "blocks" USING btree ("ip");
  CREATE INDEX "blocks_system_idx" ON "blocks" USING btree ("system_id");
  CREATE INDEX "blocks_detection_idx" ON "blocks" USING btree ("detection_id");
  CREATE INDEX "blocks_expires_at_idx" ON "blocks" USING btree ("expires_at");
  CREATE INDEX "blocks_status_idx" ON "blocks" USING btree ("status");
  CREATE INDEX "blocks_updated_at_idx" ON "blocks" USING btree ("updated_at");
  CREATE INDEX "blocks_created_at_idx" ON "blocks" USING btree ("created_at");
  CREATE INDEX "ip_status_idx" ON "blocks" USING btree ("ip","status");
  CREATE INDEX "status_expiresAt_idx" ON "blocks" USING btree ("status","expires_at");
  CREATE INDEX "notifications_detection_idx" ON "notifications" USING btree ("detection_id");
  CREATE INDEX "notifications_system_idx" ON "notifications" USING btree ("system_id");
  CREATE INDEX "notifications_ip_idx" ON "notifications" USING btree ("ip");
  CREATE INDEX "notifications_status_idx" ON "notifications" USING btree ("status");
  CREATE INDEX "notifications_sent_at_idx" ON "notifications" USING btree ("sent_at");
  CREATE INDEX "notifications_updated_at_idx" ON "notifications" USING btree ("updated_at");
  CREATE INDEX "notifications_created_at_idx" ON "notifications" USING btree ("created_at");
  CREATE INDEX "system_sentAt_idx" ON "notifications" USING btree ("system_id","sent_at");
  CREATE UNIQUE INDEX "ml_models_version_idx" ON "ml_models" USING btree ("version");
  CREATE INDEX "ml_models_trained_at_idx" ON "ml_models" USING btree ("trained_at");
  CREATE INDEX "ml_models_active_idx" ON "ml_models" USING btree ("active");
  CREATE INDEX "ml_models_updated_at_idx" ON "ml_models" USING btree ("updated_at");
  CREATE INDEX "ml_models_created_at_idx" ON "ml_models" USING btree ("created_at");
  ALTER TABLE "soc_actions" ADD CONSTRAINT "soc_actions_detection_id_detections_id_fk" FOREIGN KEY ("detection_id") REFERENCES "public"."detections"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "soc_actions" ADD CONSTRAINT "soc_actions_block_id_blocks_id_fk" FOREIGN KEY ("block_id") REFERENCES "public"."blocks"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_allowlist_fk" FOREIGN KEY ("allowlist_id") REFERENCES "public"."allowlist"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_detections_fk" FOREIGN KEY ("detections_id") REFERENCES "public"."detections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_blocks_fk" FOREIGN KEY ("blocks_id") REFERENCES "public"."blocks"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_notifications_fk" FOREIGN KEY ("notifications_id") REFERENCES "public"."notifications"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_ml_models_fk" FOREIGN KEY ("ml_models_id") REFERENCES "public"."ml_models"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "soc_actions_detection_idx" ON "soc_actions" USING btree ("detection_id");
  CREATE INDEX "soc_actions_block_idx" ON "soc_actions" USING btree ("block_id");
  CREATE INDEX "payload_locked_documents_rels_allowlist_id_idx" ON "payload_locked_documents_rels" USING btree ("allowlist_id");
  CREATE INDEX "payload_locked_documents_rels_detections_id_idx" ON "payload_locked_documents_rels" USING btree ("detections_id");
  CREATE INDEX "payload_locked_documents_rels_blocks_id_idx" ON "payload_locked_documents_rels" USING btree ("blocks_id");
  CREATE INDEX "payload_locked_documents_rels_notifications_id_idx" ON "payload_locked_documents_rels" USING btree ("notifications_id");
  CREATE INDEX "payload_locked_documents_rels_ml_models_id_idx" ON "payload_locked_documents_rels" USING btree ("ml_models_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "allowlist" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "detections" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "blocks" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "notifications" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "ml_models" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "allowlist" CASCADE;
  DROP TABLE "detections" CASCADE;
  DROP TABLE "blocks" CASCADE;
  DROP TABLE "notifications" CASCADE;
  DROP TABLE "ml_models" CASCADE;
  ALTER TABLE "soc_actions" DROP CONSTRAINT "soc_actions_detection_id_detections_id_fk";
  
  ALTER TABLE "soc_actions" DROP CONSTRAINT "soc_actions_block_id_blocks_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_allowlist_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_detections_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_blocks_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_notifications_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_ml_models_fk";
  
  ALTER TABLE "soc_actions" ALTER COLUMN "action" SET DATA TYPE text;
  DROP TYPE "public"."enum_soc_actions_action";
  CREATE TYPE "public"."enum_soc_actions_action" AS ENUM('Reconocido', 'Falso positivo', 'Cerrado', 'Bloqueo solicitado', 'Reenvío solicitado', 'Nota');
  ALTER TABLE "soc_actions" ALTER COLUMN "action" SET DATA TYPE "public"."enum_soc_actions_action" USING "action"::"public"."enum_soc_actions_action";
  DROP INDEX "soc_actions_detection_idx";
  DROP INDEX "soc_actions_block_idx";
  DROP INDEX "payload_locked_documents_rels_allowlist_id_idx";
  DROP INDEX "payload_locked_documents_rels_detections_id_idx";
  DROP INDEX "payload_locked_documents_rels_blocks_id_idx";
  DROP INDEX "payload_locked_documents_rels_notifications_id_idx";
  DROP INDEX "payload_locked_documents_rels_ml_models_id_idx";
  ALTER TABLE "soc_actions" ALTER COLUMN "event_id" SET NOT NULL;
  ALTER TABLE "soc_actions" DROP COLUMN "detection_id";
  ALTER TABLE "soc_actions" DROP COLUMN "block_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "allowlist_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "detections_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "blocks_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "notifications_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "ml_models_id";
  DROP TYPE "public"."enum_detections_source";
  DROP TYPE "public"."enum_detections_severity";
  DROP TYPE "public"."enum_detections_status";
  DROP TYPE "public"."enum_blocks_status";
  DROP TYPE "public"."enum_notifications_channel";
  DROP TYPE "public"."enum_notifications_status";`)
}
