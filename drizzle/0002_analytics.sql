CREATE TYPE "public"."analytics_event_type" AS ENUM('pageview', 'click', 'conversion');--> statement-breakpoint
CREATE TABLE "analytics_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "analytics_event_type" NOT NULL,
	"path" text NOT NULL,
	"locale" text,
	"pillar_slug" text,
	"project_slug" text,
	"label" text,
	"target" text,
	"referrer" text,
	"device" text NOT NULL,
	"visitor_id" text NOT NULL,
	"session_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "analytics_events_created_at_index" ON "analytics_events" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "analytics_events_type_created_at_index" ON "analytics_events" USING btree ("type","created_at");--> statement-breakpoint
CREATE INDEX "analytics_events_project_slug_created_at_index" ON "analytics_events" USING btree ("project_slug","created_at");