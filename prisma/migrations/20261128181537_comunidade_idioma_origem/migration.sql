-- CreateTable
CREATE TABLE "CommunityMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'EXPLORADOR',
    "status" TEXT NOT NULL DEFAULT 'ATIVO',
    "verifiedTraveler" BOOLEAN NOT NULL DEFAULT false,
    "ambassadorSince" DATETIME,
    "ambassadorSource" TEXT,
    "creatorStatus" TEXT,
    "creatorProfile" TEXT NOT NULL DEFAULT '{}',
    "creatorReviewedAt" DATETIME,
    "pixKeyType" TEXT,
    "pixKey" TEXT,
    "termsVersion" TEXT NOT NULL,
    "termsAcceptedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "userId" TEXT NOT NULL,
    CONSTRAINT "CommunityMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ReferralClick" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "visitorId" TEXT NOT NULL,
    "path" TEXT NOT NULL DEFAULT '/',
    "source" TEXT NOT NULL DEFAULT 'LINK',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memberId" TEXT NOT NULL,
    CONSTRAINT "ReferralClick_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Referral" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "clickId" TEXT,
    "clickedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "memberId" TEXT NOT NULL,
    "referredUserId" TEXT NOT NULL,
    CONSTRAINT "Referral_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Referral_referredUserId_fkey" FOREIGN KEY ("referredUserId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Commission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "attributionSource" TEXT NOT NULL,
    "clickId" TEXT,
    "attributedAt" DATETIME NOT NULL,
    "rateBps" INTEGER NOT NULL,
    "baseAmount" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "releasedAt" DATETIME,
    "canceledAt" DATETIME,
    "convertedAt" DATETIME,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "bookingId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "campaignId" TEXT,
    "payoutId" TEXT,
    CONSTRAINT "Commission_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Commission_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Commission_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Commission_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "Payout" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Payout" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amount" INTEGER NOT NULL,
    "pixKeyType" TEXT NOT NULL,
    "pixKey" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SOLICITADO',
    "requestedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" DATETIME,
    "receipt" TEXT,
    "adminNote" TEXT,
    "processedBy" TEXT,
    "memberId" TEXT NOT NULL,
    CONSTRAINT "Payout_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CreditLot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amount" INTEGER NOT NULL,
    "remaining" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "commissionId" TEXT NOT NULL,
    CONSTRAINT "CreditLot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "CreditLot_commissionId_fkey" FOREIGN KEY ("commissionId") REFERENCES "Commission" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "BonusLot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "amount" INTEGER NOT NULL,
    "remaining" INTEGER NOT NULL,
    "grantedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" DATETIME NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ATIVO',
    "notice30At" DATETIME,
    "notice7At" DATETIME,
    "userId" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "commissionId" TEXT,
    CONSTRAINT "BonusLot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BonusLot_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "BonusLot_commissionId_fkey" FOREIGN KEY ("commissionId") REFERENCES "Commission" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Campaign" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "conditions" TEXT NOT NULL DEFAULT '',
    "audience" TEXT NOT NULL DEFAULT '[]',
    "propertyIds" TEXT NOT NULL DEFAULT '[]',
    "bonusType" TEXT NOT NULL DEFAULT 'PERCENT',
    "bonusValue" INTEGER NOT NULL,
    "minEligibleAmount" INTEGER NOT NULL DEFAULT 0,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "bonusValidityDays" INTEGER NOT NULL DEFAULT 180,
    "budget" INTEGER NOT NULL DEFAULT 0,
    "perMemberCap" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ATIVA',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "WalletTransaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bucket" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "commissionId" TEXT,
    "creditLotId" TEXT,
    "bonusLotId" TEXT,
    "payoutId" TEXT,
    "actorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "bookingId" TEXT,
    CONSTRAINT "WalletTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "WalletTransaction_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entityId" TEXT,
    "data" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Partnership" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "value" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PROPOSTA',
    "propertyId" TEXT,
    "startsAt" DATETIME,
    "endsAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "memberId" TEXT NOT NULL,
    CONSTRAINT "Partnership_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "CommunityMember" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "QuoteRequest" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "originIbge" INTEGER,
    "originCity" TEXT NOT NULL,
    "originState" TEXT NOT NULL,
    "destinationSlug" TEXT,
    "checkIn" DATETIME,
    "checkOut" DATETIME,
    "guests" INTEGER NOT NULL,
    "locale" TEXT NOT NULL DEFAULT 'pt',
    "visitorId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    CONSTRAINT "QuoteRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "checkIn" DATETIME NOT NULL,
    "checkOut" DATETIME NOT NULL,
    "guests" INTEGER NOT NULL,
    "message" TEXT,
    "totalPrice" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDENTE',
    "originCity" TEXT,
    "originState" TEXT,
    "distanceKm" INTEGER,
    "clubNights" INTEGER NOT NULL DEFAULT 0,
    "clubPayout" INTEGER NOT NULL DEFAULT 0,
    "paymentStatus" TEXT NOT NULL DEFAULT 'PENDENTE',
    "paymentValidatedAt" DATETIME,
    "refundedAmount" INTEGER NOT NULL DEFAULT 0,
    "refundedAt" DATETIME,
    "eligibleAmount" INTEGER,
    "walletCreditUsed" INTEGER NOT NULL DEFAULT 0,
    "walletBonusUsed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guestId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    CONSTRAINT "Booking_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "Property" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("checkIn", "checkOut", "clubNights", "clubPayout", "createdAt", "distanceKm", "guestId", "guests", "id", "message", "originCity", "originState", "propertyId", "status", "totalPrice") SELECT "checkIn", "checkOut", "clubNights", "clubPayout", "createdAt", "distanceKm", "guestId", "guests", "id", "message", "originCity", "originState", "propertyId", "status", "totalPrice" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE TABLE "new_Property" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "story" TEXT NOT NULL,
    "hostStory" TEXT,
    "maxGuests" INTEGER NOT NULL,
    "bedrooms" INTEGER NOT NULL,
    "beds" INTEGER NOT NULL,
    "bathrooms" INTEGER NOT NULL,
    "suites" INTEGER NOT NULL DEFAULT 0,
    "rooms" TEXT NOT NULL DEFAULT '[]',
    "pricePerNight" INTEGER NOT NULL,
    "cleaningFee" INTEGER NOT NULL DEFAULT 0,
    "amenities" TEXT NOT NULL DEFAULT '[]',
    "sustainability" TEXT NOT NULL DEFAULT '[]',
    "petFriendly" BOOLEAN NOT NULL DEFAULT false,
    "kidFriendly" BOOLEAN NOT NULL DEFAULT true,
    "neighborhood" TEXT,
    "driveTip" TEXT,
    "latitude" REAL,
    "longitude" REAL,
    "videoUrl" TEXT,
    "instagramUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'RASCUNHO',
    "curation" TEXT NOT NULL DEFAULT '{}',
    "curationNotes" TEXT,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "referralEligible" BOOLEAN NOT NULL DEFAULT true,
    "walletEligible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "typeId" TEXT NOT NULL,
    "cityId" TEXT NOT NULL,
    "ownerId" TEXT,
    CONSTRAINT "Property_typeId_fkey" FOREIGN KEY ("typeId") REFERENCES "Category" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Property_cityId_fkey" FOREIGN KEY ("cityId") REFERENCES "City" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Property_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Property" ("amenities", "bathrooms", "bedrooms", "beds", "cityId", "cleaningFee", "createdAt", "curation", "curationNotes", "driveTip", "featured", "hostStory", "id", "instagramUrl", "kidFriendly", "latitude", "longitude", "maxGuests", "neighborhood", "ownerId", "petFriendly", "pricePerNight", "rooms", "slug", "status", "story", "suites", "summary", "sustainability", "title", "typeId", "updatedAt", "videoUrl") SELECT "amenities", "bathrooms", "bedrooms", "beds", "cityId", "cleaningFee", "createdAt", "curation", "curationNotes", "driveTip", "featured", "hostStory", "id", "instagramUrl", "kidFriendly", "latitude", "longitude", "maxGuests", "neighborhood", "ownerId", "petFriendly", "pricePerNight", "rooms", "slug", "status", "story", "suites", "summary", "sustainability", "title", "typeId", "updatedAt", "videoUrl" FROM "Property";
DROP TABLE "Property";
ALTER TABLE "new_Property" RENAME TO "Property";
CREATE UNIQUE INDEX "Property_slug_key" ON "Property"("slug");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "CommunityMember_code_key" ON "CommunityMember"("code");

-- CreateIndex
CREATE UNIQUE INDEX "CommunityMember_userId_key" ON "CommunityMember"("userId");

-- CreateIndex
CREATE INDEX "ReferralClick_memberId_createdAt_idx" ON "ReferralClick"("memberId", "createdAt");

-- CreateIndex
CREATE INDEX "ReferralClick_visitorId_idx" ON "ReferralClick"("visitorId");

-- CreateIndex
CREATE UNIQUE INDEX "Referral_referredUserId_key" ON "Referral"("referredUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Commission_bookingId_key" ON "Commission"("bookingId");

-- CreateIndex
CREATE INDEX "Commission_memberId_status_idx" ON "Commission"("memberId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CreditLot_commissionId_key" ON "CreditLot"("commissionId");

-- CreateIndex
CREATE INDEX "BonusLot_userId_status_expiresAt_idx" ON "BonusLot"("userId", "status", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "BonusLot_campaignId_commissionId_key" ON "BonusLot"("campaignId", "commissionId");

-- CreateIndex
CREATE INDEX "WalletTransaction_userId_createdAt_idx" ON "WalletTransaction"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletTransaction_bookingId_idx" ON "WalletTransaction"("bookingId");

-- CreateIndex
CREATE INDEX "AuditLog_entity_entityId_idx" ON "AuditLog"("entity", "entityId");

-- CreateIndex
CREATE INDEX "QuoteRequest_createdAt_idx" ON "QuoteRequest"("createdAt");
