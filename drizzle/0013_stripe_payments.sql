CREATE TABLE "stripe_event" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "invoice" DROP CONSTRAINT "invoice_amount_paid_matches_status";--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "source" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment" ADD COLUMN "stripe_payment_intent_id" text;--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_stripePaymentIntentId_unique" UNIQUE("stripe_payment_intent_id");--> statement-breakpoint
ALTER TABLE "invoice" ADD CONSTRAINT "invoice_amount_paid_matches_status" CHECK ("invoice"."amount_paid" >= 0 and case "invoice"."status" when 'paid' then "invoice"."amount_paid" >= "invoice"."total" when 'sent' then "invoice"."amount_paid" = 0 or "invoice"."amount_paid" < "invoice"."total" else "invoice"."amount_paid" = 0 end);--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_source_valid" CHECK ("payment"."source" in ('manual', 'stripe'));--> statement-breakpoint
ALTER TABLE "payment" ADD CONSTRAINT "payment_intent_when_stripe" CHECK (("payment"."source" = 'stripe') = ("payment"."stripe_payment_intent_id" is not null));