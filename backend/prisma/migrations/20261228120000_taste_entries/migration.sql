CREATE TABLE "TasteEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "itemType" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "creator" TEXT,
    "genres" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "rating" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TasteEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TasteEntry_userId_source_externalId_key"
ON "TasteEntry"("userId", "source", "externalId");

CREATE INDEX "TasteEntry_userId_itemType_idx"
ON "TasteEntry"("userId", "itemType");

ALTER TABLE "TasteEntry"
ADD CONSTRAINT "TasteEntry_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "User"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
