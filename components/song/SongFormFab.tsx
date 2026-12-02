"use client";

import { useState } from "react";
import { CircleHelp, Plus, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function SongFormFab({ isPending, onHelp }: { isPending: boolean; onHelp: () => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 flex flex-col items-end gap-2 md:bottom-6">
      <div
        id="song-form-fab-actions"
        className={cn(
          "flex flex-col items-end gap-2 transition-all duration-200",
          expanded ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
        )}
        aria-hidden={!expanded}
      >
        <Button
          type="button"
          variant="secondary"
          className="rounded-full shadow-md"
          tabIndex={expanded ? 0 : -1}
          onClick={() => {
            onHelp();
            setExpanded(false);
          }}
        >
          <CircleHelp className="size-4" />
          Ajuda da cifra
        </Button>
        <Button
          type="submit"
          className="rounded-full shadow-md"
          disabled={isPending}
          tabIndex={expanded ? 0 : -1}
        >
          <Save className="size-4" />
          {isPending ? "Salvando..." : "Salvar"}
        </Button>
      </div>
      <Button
        type="button"
        size="icon"
        className="size-14 rounded-full shadow-lg"
        aria-label={expanded ? "Fechar ações" : "Abrir ações"}
        aria-expanded={expanded}
        aria-controls="song-form-fab-actions"
        onClick={() => setExpanded((v) => !v)}
      >
        <Plus className={cn("size-6 transition-transform duration-200", expanded && "rotate-45")} />
      </Button>
    </div>
  );
}
