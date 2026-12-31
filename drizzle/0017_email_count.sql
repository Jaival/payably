CREATE TABLE "email_count" (
	"key" text NOT NULL,
	"day" date NOT NULL,
	"count" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "email_count_key_day_pk" PRIMARY KEY("key","day")
);
