-- CreateTable
CREATE TABLE "Metronome" (
    "id" TEXT NOT NULL,
    "playlistId" TEXT NOT NULL,
    "bpm" INTEGER NOT NULL DEFAULT 72,
    "beatsPerBar" INTEGER NOT NULL DEFAULT 4,
    "startAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Metronome_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Metronome_playlistId_key" ON "Metronome"("playlistId");

-- AddForeignKey
ALTER TABLE "Metronome" ADD CONSTRAINT "Metronome_playlistId_fkey" FOREIGN KEY ("playlistId") REFERENCES "Playlist"("id") ON DELETE CASCADE ON UPDATE CASCADE;
