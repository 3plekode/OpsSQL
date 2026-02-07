
CREATE TABLE "public"."users" (
    "id" SERIAL PRIMARY KEY,
    "username" VARCHAR(255) NOT NULL,
    "email" VARCHAR(255) NOT NULL, -- UNIQUE removed
    "created_at" TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    "active" BOOLEAN DEFAULT FALSE, -- Default changed
    "bio" TEXT -- Column added
);

-- posts table removed

CREATE TABLE "public"."added_table" (
    "id" INTEGER
);
