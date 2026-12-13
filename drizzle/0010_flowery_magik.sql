CREATE TABLE "avisos_de_cobro" (
	"evento" text PRIMARY KEY NOT NULL,
	"user_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "avisos_de_cobro_cuenta_dia" UNIQUE("user_id","dia")
);
--> statement-breakpoint
ALTER TABLE "avisos_de_cobro" ADD CONSTRAINT "avisos_de_cobro_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;