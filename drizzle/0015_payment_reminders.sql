CREATE TABLE "invoice_reminder" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"invoice_id" uuid NOT NULL,
	"days" integer NOT NULL,
	"status" text DEFAULT 'sending' NOT NULL,
	"sent_to" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invoice_reminder_invoice_id_days_unique" UNIQUE("invoice_id","days"),
	CONSTRAINT "invoice_reminder_status_valid" CHECK ("invoice_reminder"."status" in ('sending', 'sent', 'failed', 'unknown'))
);
--> statement-breakpoint
ALTER TABLE "invoice_event" DROP CONSTRAINT "invoice_event_type_valid";--> statement-breakpoint
ALTER TABLE "business_profile" ADD COLUMN "reminder_days" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice" ADD COLUMN "reminders_paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "invoice_reminder" ADD CONSTRAINT "invoice_reminder_invoice_id_invoice_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoice"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoice_event" ADD CONSTRAINT "invoice_event_type_valid" CHECK ("invoice_event"."type" in ('sent', 'emailed', 'paid', 'unpaid', 'payment_recorded', 'payment_removed', 'voided', 'reminder_sent'));