CREATE TABLE "alumnos_de_clase" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clase_id" uuid NOT NULL,
	"alias" text NOT NULL,
	"pin_huella" text NOT NULL,
	"pin_version" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "avance_de_alumno" (
	"alumno_id" uuid PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profesor_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"codigo" text NOT NULL,
	"entrada_abierta" boolean DEFAULT true NOT NULL,
	"curso" text,
	"inicio" date NOT NULL,
	"fin_primero" date NOT NULL,
	"fin_segundo" date NOT NULL,
	"fin" date NOT NULL,
	"archivada_en" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "clases_codigo_unique" UNIQUE("codigo")
);
--> statement-breakpoint
CREATE TABLE "hitos_de_alumno" (
	"alumno_id" uuid NOT NULL,
	"unit_id" text NOT NULL,
	"leccion" smallint NOT NULL,
	"dia" date NOT NULL,
	CONSTRAINT "hitos_de_alumno_alumno_id_unit_id_leccion_pk" PRIMARY KEY("alumno_id","unit_id","leccion")
);
--> statement-breakpoint
CREATE TABLE "simulacros_de_alumno" (
	"alumno_id" uuid NOT NULL,
	"tarea_id" uuid NOT NULL,
	"dia" date NOT NULL,
	"notas" jsonb NOT NULL,
	CONSTRAINT "simulacros_de_alumno_alumno_id_tarea_id_pk" PRIMARY KEY("alumno_id","tarea_id")
);
--> statement-breakpoint
CREATE TABLE "tareas" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"clase_id" uuid NOT NULL,
	"tipo" text DEFAULT 'unidades' NOT NULL,
	"unidades" jsonb NOT NULL,
	"desde" date NOT NULL,
	"hasta" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tareas_para" (
	"tarea_id" uuid NOT NULL,
	"alumno_id" uuid NOT NULL,
	CONSTRAINT "tareas_para_tarea_id_alumno_id_pk" PRIMARY KEY("tarea_id","alumno_id")
);
--> statement-breakpoint
ALTER TABLE "alumnos_de_clase" ADD CONSTRAINT "alumnos_de_clase_clase_id_clases_id_fk" FOREIGN KEY ("clase_id") REFERENCES "public"."clases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "avance_de_alumno" ADD CONSTRAINT "avance_de_alumno_alumno_id_alumnos_de_clase_id_fk" FOREIGN KEY ("alumno_id") REFERENCES "public"."alumnos_de_clase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clases" ADD CONSTRAINT "clases_profesor_id_users_id_fk" FOREIGN KEY ("profesor_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hitos_de_alumno" ADD CONSTRAINT "hitos_de_alumno_alumno_id_alumnos_de_clase_id_fk" FOREIGN KEY ("alumno_id") REFERENCES "public"."alumnos_de_clase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulacros_de_alumno" ADD CONSTRAINT "simulacros_de_alumno_alumno_id_alumnos_de_clase_id_fk" FOREIGN KEY ("alumno_id") REFERENCES "public"."alumnos_de_clase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "simulacros_de_alumno" ADD CONSTRAINT "simulacros_de_alumno_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas" ADD CONSTRAINT "tareas_clase_id_clases_id_fk" FOREIGN KEY ("clase_id") REFERENCES "public"."clases"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas_para" ADD CONSTRAINT "tareas_para_tarea_id_tareas_id_fk" FOREIGN KEY ("tarea_id") REFERENCES "public"."tareas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tareas_para" ADD CONSTRAINT "tareas_para_alumno_id_alumnos_de_clase_id_fk" FOREIGN KEY ("alumno_id") REFERENCES "public"."alumnos_de_clase"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "alumnos_alias_idx" ON "alumnos_de_clase" USING btree ("clase_id",lower("alias"));--> statement-breakpoint
CREATE INDEX "clases_profesor_idx" ON "clases" USING btree ("profesor_id");--> statement-breakpoint
CREATE INDEX "hitos_alumno_dia_idx" ON "hitos_de_alumno" USING btree ("alumno_id","dia");--> statement-breakpoint
CREATE INDEX "tareas_clase_hasta_idx" ON "tareas" USING btree ("clase_id","hasta");