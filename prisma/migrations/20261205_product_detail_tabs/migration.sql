-- Optional fields; existing product information is preserved.
ALTER TABLE "products" ADD COLUMN "safetyInformation" TEXT, ADD COLUMN "storageInstructions" TEXT;
