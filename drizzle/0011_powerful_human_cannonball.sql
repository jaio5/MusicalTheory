CREATE TABLE "contratos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"plan" text NOT NULL,
	"periodo" text NOT NULL,
	"condiciones" text NOT NULL,
	"aceptadas_en" timestamp with time zone NOT NULL,
	"empezar_ya_en" timestamp with time zone NOT NULL,
	"mayor_de_edad_en" timestamp with time zone NOT NULL,
	"sesion" text,
	"suscripcion" text,
	"contratado_en" timestamp with time zone,
	"confirmado_en" timestamp with time zone,
	"desistido_en" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contratos_sesion_unique" UNIQUE("sesion")
);
--> statement-breakpoint
ALTER TABLE "contratos" ADD CONSTRAINT "contratos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "contratos_user_idx" ON "contratos" USING btree ("user_id","created_at");