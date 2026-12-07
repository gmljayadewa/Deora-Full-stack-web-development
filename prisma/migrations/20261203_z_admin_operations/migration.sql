ALTER TABLE "newsletter_subscribers" ADD COLUMN "unsubscribedAt" TIMESTAMP(3), ADD COLUMN "consentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "orders" ADD COLUMN "courierName" TEXT, ADD COLUMN "trackingNumber" TEXT, ADD COLUMN "trackingUrl" TEXT, ADD COLUMN "estimatedDelivery" TIMESTAMP(3);
