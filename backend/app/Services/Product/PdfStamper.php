<?php

namespace App\Services\Product;

use Illuminate\Support\Facades\Log;
use setasign\Fpdi\Fpdi;
use setasign\Fpdi\PdfParser\StreamReader;

/** Rewrites PDFs: a buyer watermark on every page, or only the first pages for a free preview. */
class PdfStamper
{
    /** Returns the original bytes when the PDF uses a feature the parser cannot read. */
    public function watermark(string $bytes, string $label): string
    {
        return $this->rewrite($bytes, $label) ?? $bytes;
    }

    /** First $pages pages, or null when the PDF cannot be split — never the full file. */
    public function preview(string $bytes, int $pages): ?string
    {
        return $this->rewrite($bytes, 'AB Study Hub free preview', $pages);
    }

    private function rewrite(string $bytes, string $label, ?int $limit = null): ?string
    {
        try {
            $pdf = new class extends Fpdi
            {
                public function stamp(string $label, float $w, float $h): void
                {
                    $this->SetFont('Helvetica', '', 10);
                    $this->SetTextColor(150, 155, 170);
                    $this->SetXY(0, $h - 7);
                    $this->Cell($w, 5, $label, 0, 0, 'C');
                    $this->SetFont('Helvetica', '', 18);
                    $this->SetTextColor(226, 229, 238);
                    foreach ([0.3, 0.62] as $at) {
                        $rad = deg2rad(32);
                        $cx = $w / 2 * $this->k;
                        $cy = ($h - $h * $at) * $this->k;
                        $this->_out(sprintf('q %.5F %.5F %.5F %.5F %.2F %.2F cm 1 0 0 1 %.2F %.2F cm', cos($rad), sin($rad), -sin($rad), cos($rad), $cx, $cy, -$cx, -$cy));
                        $this->Text(($w - $this->GetStringWidth($label)) / 2, $h * $at, $label);
                        $this->_out('Q');
                    }
                }
            };
            $pdf->SetAutoPageBreak(false);
            $count = $pdf->setSourceFile(StreamReader::createByString($bytes));
            // Text only: FPDF's core fonts are Latin-1.
            $label = mb_convert_encoding($label, 'ISO-8859-1', 'UTF-8');

            for ($n = 1; $n <= min($count, $limit ?? $count); $n++) {
                $tpl = $pdf->importPage($n);
                $size = $pdf->getTemplateSize($tpl);
                $pdf->AddPage($size['orientation'], [$size['width'], $size['height']]);
                $pdf->stamp($label, $size['width'], $size['height']); // under the page's own content
                $pdf->useTemplate($tpl);
                $pdf->SetXY(0, 0);
            }

            return $pdf->Output('S');
        } catch (\Throwable $e) {
            Log::warning('PDF could not be rewritten', ['error' => $e->getMessage()]);

            return null;
        }
    }
}
