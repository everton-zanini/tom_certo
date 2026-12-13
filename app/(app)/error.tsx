"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h2 className="text-lg font-semibold">Não foi possível carregar esta tela</h2>
      <p className="text-sm text-muted-foreground">Pode ter sido uma falha passageira. Tente de novo.</p>
      <Button onClick={() => retry()}>Tentar de novo</Button>
    </div>
  );
}
