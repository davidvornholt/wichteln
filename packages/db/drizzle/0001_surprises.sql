CREATE TABLE "surprises" (
	"person_id" uuid PRIMARY KEY NOT NULL,
	"sender" text NOT NULL,
	"greeting" text NOT NULL,
	"title" text NOT NULL,
	"subtitle" text NOT NULL,
	"invitation" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"released_at" timestamp with time zone,
	"opened_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "surprises" ADD CONSTRAINT "surprises_person_id_people_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."people"("id") ON DELETE cascade ON UPDATE no action;