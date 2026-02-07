
CREATE TABLE "public"."users" (
    "id" SERIAL PRIMARY KEY,
    "username" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL UNIQUE,
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN DEFAULT TRUE
);

CREATE TABLE "public"."posts" (
    "id" SERIAL PRIMARY KEY,
    "user_id" INTEGER NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "content" TEXT,
    CONSTRAINT "fk_user" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id")
);

CREATE TABLE "public"."removed_table" (
    "id" INTEGER
);
