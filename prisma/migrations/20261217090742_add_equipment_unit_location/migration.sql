-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_EquipmentAssessment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inspectionId" TEXT NOT NULL,
    "installationId" TEXT NOT NULL,
    "unitNumber" INTEGER NOT NULL DEFAULT 1,
    "location" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL,
    "note" TEXT,
    "photoPath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EquipmentAssessment_inspectionId_fkey" FOREIGN KEY ("inspectionId") REFERENCES "Inspection" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "EquipmentAssessment_installationId_fkey" FOREIGN KEY ("installationId") REFERENCES "Installation" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_EquipmentAssessment" ("createdAt", "id", "inspectionId", "installationId", "note", "photoPath", "status", "unitNumber", "updatedAt") SELECT "createdAt", "id", "inspectionId", "installationId", "note", "photoPath", "status", "unitNumber", "updatedAt" FROM "EquipmentAssessment";
DROP TABLE "EquipmentAssessment";
ALTER TABLE "new_EquipmentAssessment" RENAME TO "EquipmentAssessment";
CREATE UNIQUE INDEX "EquipmentAssessment_inspectionId_installationId_unitNumber_key" ON "EquipmentAssessment"("inspectionId", "installationId", "unitNumber");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
