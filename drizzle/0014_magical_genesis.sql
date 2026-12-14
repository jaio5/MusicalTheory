CREATE TABLE "tutoriales" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"titulo" text NOT NULL,
	"video" text NOT NULL,
	"inicio_ms" integer DEFAULT 0 NOT NULL,
	"ritmo_milesimas" integer DEFAULT 1000 NOT NULL,
	"fichero" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tutoriales" ADD CONSTRAINT "tutoriales_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tutoriales_user_updated_idx" ON "tutoriales" USING btree ("user_id","updated_at");