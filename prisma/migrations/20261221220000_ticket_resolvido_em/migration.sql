-- E3 (MEL-03): hora real da resolução.
ALTER TABLE "Ticket" ADD COLUMN "resolvidoEm" TIMESTAMP(3);

-- Chamados já resolvidos ou fechados: a resolução vigente é a última registrada no histórico.
UPDATE "Ticket" t
SET "resolvidoEm" = h.ultima
FROM (
  SELECT "ticketId", MAX("criadoEm") AS ultima
  FROM "TicketHistory"
  WHERE "type" = 'MUDANCA_STATUS' AND "content"->>'to' = 'RESOLVIDO'
  GROUP BY "ticketId"
) h
WHERE h."ticketId" = t.id AND t.status IN ('RESOLVIDO', 'FECHADO');
