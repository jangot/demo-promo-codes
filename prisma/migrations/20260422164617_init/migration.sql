-- CreateTable
CREATE TABLE "promo_codes" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "discountPercent" INTEGER NOT NULL,
    "activationLimit" INTEGER NOT NULL,
    "activatedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "promo_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activations" (
    "id" SERIAL NOT NULL,
    "promoCodeId" INTEGER NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "activations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "promo_codes_code_key" ON "promo_codes"("code");

-- CreateIndex
CREATE UNIQUE INDEX "activations_promoCodeId_email_key" ON "activations"("promoCodeId", "email");

-- AddForeignKey
ALTER TABLE "activations" ADD CONSTRAINT "activations_promoCodeId_fkey" FOREIGN KEY ("promoCodeId") REFERENCES "promo_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Check constraints (Prisma does not support them natively)
ALTER TABLE "promo_codes"
  ADD CONSTRAINT "promo_codes_discount_percent_check"
  CHECK ("discountPercent" >= 1 AND "discountPercent" <= 100);

ALTER TABLE "promo_codes"
  ADD CONSTRAINT "promo_codes_activation_limit_check"
  CHECK ("activationLimit" > 0);

ALTER TABLE "promo_codes"
  ADD CONSTRAINT "promo_codes_activated_count_check"
  CHECK ("activatedCount" >= 0);
