import { Download, FileSpreadsheet } from 'lucide-react';
import { useState } from 'react';
import { stockSections } from '@/app/layout/stock-sections';
import { isApiError } from '@/core/api';
import { ar } from '@/core/i18n/ar';
import { Alert } from '@/core/ui/alert';
import { Button } from '@/core/ui/button';
import { Card, CardHeader } from '@/core/ui/card';
import { Dialog } from '@/core/ui/dialog';
import { FileField } from '@/core/ui/file-field';
import { LinkTabs } from '@/core/ui/link-tabs';
import { PageHeader } from '@/core/ui/page-header';
import { useToast } from '@/core/ui/use-toast';
import type { StockImportResult } from '../api/schemas';
import { importFileProblem, type RowError, rowErrorsFrom } from '../components/import-file';
import { ImportChanges, ImportErrors, ImportSummary } from '../components/import-result';
import { stockCopy } from '../copy';
import { useExportProducts, useStockImport } from '../hooks/use-stock';
import { capabilities } from '@/app/capabilities';

const copy = stockCopy.import;

/**
 * استيراد الجرد (v14 `POST /products/import?type=stock`): choose an .xlsx, preview what the server
 * would change (nothing saved), then save the same file with `dry_run=0` after a confirmation.
 * v16: the file may also (or only) carry `recognition_texts`; the products export has that column.
 * The quantity in the file is the counted quantity, not an increase. Nothing is retried.
 */
export function StockImportPage() {
  const importStock = useStockImport();
  const exportProducts = useExportProducts();
  const toast = useToast();
  const [file, setFile] = useState<File | null>(null);
  // A new FileField each time the page starts over, so the browser forgets the old file.
  const [fileKey, setFileKey] = useState(0);
  const [fileError, setFileError] = useState<string | undefined>();
  const [result, setResult] = useState<StockImportResult | null>(null);
  const [refusedRows, setRefusedRows] = useState<RowError[]>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const reset = () => {
    setResult(null);
    setRefusedRows([]);
    setFormError(null);
    setFileError(undefined);
  };

  const send = async (save: boolean) => {
    const problem = importFileProblem(file);
    if (problem !== null || file === null) {
      setFileError(problem ?? copy.fileRequired);
      return;
    }
    reset();
    try {
      const { data, message } = await importStock.mutateAsync({ file, save });
      setResult(data);
      if (save) toast.success(message);
    } catch (error) {
      if (!isApiError(error)) {
        setFormError(ar.api.invalidResponse);
      } else if (error.is(422, 'import_file_invalid')) {
        setFileError(error.fieldErrors['file']?.[0] ?? error.message);
      } else if (error.is(422, 'import_has_errors')) {
        setFormError(error.message);
        setRefusedRows(rowErrorsFrom(error.fieldErrors));
      } else {
        setFormError(error.message);
      }
    } finally {
      setConfirming(false);
    }
  };

  const startOver = () => {
    reset();
    setFile(null);
    setFileKey((key) => key + 1);
  };

  const previewErrors: RowError[] =
    result?.errors.map((error) => ({
      row: error.row,
      column: null,
      productCode: error.product_code,
      message: error.message,
    })) ?? [];
  const changesCount = result
    ? result.summary.quantity_changed + result.summary.cost_changed + result.summary.recognition_texts_changed
    : 0;
  const canSave = result !== null && result.dry_run && result.summary.errors_count === 0 && changesCount > 0;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={stockCopy.page.title} />
      <LinkTabs label={ar.stockSections.label} tabs={stockSections} />
      <Card className="flex flex-col gap-6">
        <CardHeader
          title={copy.title}
          description={copy.intro}
          action={
            <Button
              variant="secondary"
              loading={exportProducts.isPending}
              onClick={() => {
                exportProducts.mutate();
              }}
            >
              <Download className="size-4" aria-hidden="true" />
              {copy.download}
            </Button>
          }
        />
        {exportProducts.isError && (
          <Alert tone="danger">
            {isApiError(exportProducts.error) ? exportProducts.error.message : ar.api.invalidResponse}
          </Alert>
        )}
        <Alert tone="info">{copy.countedNotAdded}</Alert>
        {capabilities.units && <Alert tone="info">{copy.baseUnitNote}</Alert>}
        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold text-ink">{copy.columnsTitle}</h3>
          <ul className="flex flex-col gap-1 text-sm text-muted">
            {copy.columns.map(([column, meaning]) => (
              <li key={column}>
                <code className="font-semibold text-ink" dir="ltr">
                  {column}
                </code>
                : {meaning}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">{copy.emptyCellHint}</p>
          <p className="text-sm text-muted">{copy.textsOnlyHint}</p>
        </div>
        <div className="flex items-end gap-4">
          <FileField
            key={fileKey}
            className="w-96"
            label={copy.file}
            chooseLabel={copy.choose}
            emptyText={copy.noFile}
            hint={copy.fileHint}
            error={fileError}
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onFile={(chosen) => {
              setFile(chosen);
              reset();
            }}
          />
          <Button
            variant="secondary"
            loading={importStock.isPending && !confirming}
            disabled={importStock.isPending}
            onClick={() => void send(false)}
          >
            <FileSpreadsheet className="size-4" aria-hidden="true" />
            {copy.preview}
          </Button>
        </div>
        {formError !== null && <Alert tone="danger">{formError}</Alert>}
        {refusedRows.length > 0 && <ImportErrors errors={refusedRows} />}
      </Card>

      {result !== null && (
        <Card className="flex flex-col gap-6">
          <CardHeader
            title={result.dry_run ? copy.previewTitle : copy.savedTitle}
            action={
              result.dry_run ? (
                <Button
                  disabled={!canSave || importStock.isPending}
                  onClick={() => {
                    setConfirming(true);
                  }}
                >
                  {copy.save}
                </Button>
              ) : (
                <Button variant="secondary" onClick={startOver}>
                  {copy.another}
                </Button>
              )
            }
          />
          <ImportSummary summary={result.summary} />
          {result.dry_run && result.summary.errors_count > 0 && (
            <Alert tone="warning">{copy.fixErrors}</Alert>
          )}
          {result.dry_run && result.summary.errors_count === 0 && changesCount === 0 && (
            <Alert tone="info">{copy.noChanges}</Alert>
          )}
          {previewErrors.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-base font-semibold text-ink">{copy.errorsTitle}</h3>
              <ImportErrors errors={previewErrors} />
            </section>
          )}
          {result.changes.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="text-base font-semibold text-ink">{copy.changesTitle}</h3>
              <ImportChanges changes={result.changes} />
            </section>
          )}
        </Card>
      )}

      <Dialog
        open={confirming}
        onClose={() => {
          if (!importStock.isPending) setConfirming(false);
        }}
        title={copy.confirmTitle}
        description={
          result
            ? copy.confirmBody(
                result.summary.quantity_changed,
                result.summary.cost_changed,
                result.summary.recognition_texts_changed,
              )
            : undefined
        }
        closeLabel={ar.common.close}
      >
        <div className="flex justify-end gap-3">
          <Button
            variant="secondary"
            disabled={importStock.isPending}
            onClick={() => {
              setConfirming(false);
            }}
          >
            {ar.common.cancel}
          </Button>
          <Button loading={importStock.isPending} onClick={() => void send(true)}>
            {copy.confirm}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
