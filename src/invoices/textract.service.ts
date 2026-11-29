import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import {
  TextractClient,
  StartExpenseAnalysisCommand,
  GetExpenseAnalysisCommand,
  type ExpenseField,
} from '@aws-sdk/client-textract';

export interface OcrField {
  key: string;
  value: string;
  confidence: number;
}

@Injectable()
export class TextractService implements OnModuleInit {
  private readonly logger = new Logger(TextractService.name);
  private client: TextractClient;
  private bucket: string;

  onModuleInit(): void {
    this.bucket = process.env.AWS_S3_BUCKET!;
    this.client = new TextractClient({
      region: process.env.AWS_TEXTRACT_REGION ?? process.env.AWS_S3_REGION!,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
      },
    });
  }

  // Textract Expense Analysis: ottimizzato per documenti finanziari (fatture, ricevute).
  // Flusso: avvia job asincrono → polling ogni 3s → estrae i campi dal risultato.
  // Durata tipica: 15-60 secondi. Timeout dopo 90s (30 tentativi × 3s).
  async analyzeExpense(s3Key: string): Promise<{ fields: OcrField[]; rawResponse: unknown }> {
    // StartExpenseAnalysis avvia il job Textract — non è bloccante, ritorna subito il JobId
    const { JobId } = await this.client.send(new StartExpenseAnalysisCommand({
      DocumentLocation: { S3Object: { Bucket: this.bucket, Name: s3Key } },
    }));

    if (!JobId) throw new Error('Textract did not return a JobId');
    this.logger.log(`Textract job started: ${JobId}`);

    const response = await this.pollJob(JobId);
    const fields: OcrField[] = [];

    // SummaryFields: i campi rilevanti della fattura (es. TOTAL, VENDOR_NAME, DATE).
    // Ogni documento nel response può avere più field con chiave e valore estratti dall'OCR.
    for (const doc of response.ExpenseDocuments ?? []) {
      for (const field of doc.SummaryFields ?? []) {
        const key = this.labelOf(field);
        const value = field.ValueDetection?.Text ?? '';
        const confidence = field.ValueDetection?.Confidence ?? 0;
        if (key && value) {
          fields.push({ key, value, confidence: Math.round(confidence) });
        }
      }
    }

    this.logger.log(`Textract extracted ${fields.length} fields from ${s3Key}`);
    return { fields, rawResponse: response };
  }

  // Polling sincrono: aspetta 3s, poi controlla lo stato. Ripete fino a SUCCEEDED o FAILED.
  // Non esiste un webhook Textract — il polling è l'unico modo per conoscere il completamento.
  private async pollJob(jobId: string, maxAttempts = 30, intervalMs = 3000) {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise(r => setTimeout(r, intervalMs));
      const result = await this.client.send(new GetExpenseAnalysisCommand({ JobId: jobId }));
      if (result.JobStatus === 'SUCCEEDED') return result;
      if (result.JobStatus === 'FAILED') throw new Error(`Textract job failed: ${result.StatusMessage}`);
    }
    throw new Error('Textract job timed out');
  }

  // La chiave del campo può venire da Type.Text (categorie predefinite, es. "TOTAL")
  // oppure da LabelDetection.Text (testo libero rilevato come etichetta nella fattura).
  private labelOf(field: ExpenseField): string {
    return field.Type?.Text ?? field.LabelDetection?.Text ?? '';
  }
}
