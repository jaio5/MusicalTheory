ALTER TABLE "password_resets" ADD COLUMN "para" text DEFAULT 'contrasena' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "correo_verificado_en" timestamp with time zone;