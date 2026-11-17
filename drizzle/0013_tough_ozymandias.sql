CREATE TABLE "devoluciones_debidas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente" text,
	"suscripcion" text NOT NULL,
	"pago" text,
	"importe" integer,
	"moneda" text,
	"motivo" text NOT NULL,
	"fallo" text,
	"cortada_el" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"devuelta_el" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reembolso_pendiente_motivo" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "reembolso_pendiente_intentos" integer DEFAULT 0 NOT NULL;