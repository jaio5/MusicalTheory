ALTER TABLE "users" ADD COLUMN "reembolso_en_curso_desde" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reembolso_pendiente" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reembolso_pendiente_al" timestamp with time zone;