CREATE TABLE "stall_checks" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"lift" text NOT NULL,
	"value" numeric(10, 2) NOT NULL,
	"unit" text NOT NULL,
	"basis" text NOT NULL,
	"source" text NOT NULL,
	"parent_id" text,
	"check_after" timestamp with time zone NOT NULL,
	"checked_at" timestamp with time zone,
	"checked_value" numeric(10, 2),
	"verdict" text,
	"next_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "stall_checks_token_idx" ON "stall_checks" USING btree ("token");--> statement-breakpoint
CREATE INDEX "stall_checks_created_idx" ON "stall_checks" USING btree ("created_at");