<?php

namespace App\Services\Study;

use App\Models\Lesson;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;

/** Notes to print or keep, made from a lesson in one language. */
class LessonPdf
{
    private const WORDS = [
        'en' => ['example' => 'Example', 'remember' => 'Remember', 'quiz' => 'Check yourself', 'answers' => 'Answers', 'levels' => [1 => 'Basic', 2 => 'Medium', 3 => 'Advanced']],
        'hi' => ['example' => 'उदाहरण', 'remember' => 'याद रखें', 'quiz' => 'खुद को परखें', 'answers' => 'उत्तर', 'levels' => [1 => 'बेसिक', 2 => 'मध्यम', 3 => 'एडवांस']],
        'pa' => ['example' => 'ਉਦਾਹਰਨ', 'remember' => 'ਯਾਦ ਰੱਖੋ', 'quiz' => 'ਆਪਣੇ ਆਪ ਨੂੰ ਪਰਖੋ', 'answers' => 'ਉੱਤਰ', 'levels' => [1 => 'ਬੇਸਿਕ', 2 => 'ਦਰਮਿਆਨਾ', 3 => 'ਐਡਵਾਂਸ']],
    ];

    public function make(Lesson $lesson, string $lang): string
    {
        $temp = storage_path('app/mpdf');
        is_dir($temp) || mkdir($temp, 0775, true);
        $otl = ['useOTL' => 0xFF]; // joins vowel signs correctly in Hindi and Punjabi
        $pdf = new Mpdf([
            'mode' => 'utf-8', 'format' => 'A4', 'margin_left' => 16, 'margin_right' => 16, 'margin_top' => 16, 'margin_bottom' => 18, 'tempDir' => $temp,
            'fontDir' => [...(new ConfigVariables())->getDefaults()['fontDir'], resource_path('fonts')],
            'fontdata' => (new FontVariables())->getDefaults()['fontdata'] + [
                'mukta' => ['R' => 'Mukta-Regular.ttf', 'B' => 'Mukta-Bold.ttf', ...$otl], 'muktamahee' => ['R' => 'MuktaMahee-Regular.ttf', 'B' => 'MuktaMahee-Bold.ttf', ...$otl],
            ],
            'default_font' => $lang === 'pa' ? 'muktamahee' : 'mukta', 'default_font_size' => 12,
            'useSubstitutions' => true, 'backupSubsFont' => ['mukta', 'muktamahee', 'dejavusanscondensed'],
        ]);
        $title = $this->pick($lesson->title, $lang);
        $pdf->SetTitle($title);
        $pdf->SetHTMLFooter('<table width="100%" style="font-size:9pt;color:#59617f"><tr><td>'.e(config('app.name')).'</td><td align="right">{PAGENO}</td></tr></table>');
        $pdf->WriteHTML(view('pdf.lesson', [
            'title' => $title, 'subject' => $lesson->subject, 'level' => self::WORDS[$lang]['levels'][$lesson->level] ?? '', 'words' => self::WORDS[$lang],
            'slides' => $lesson->content['slides'], 'quiz' => $lesson->content['quiz'], 'pick' => fn ($text) => $this->pick($text, $lang),
        ])->render());

        return $pdf->Output('', 'S');
    }

    /** Text is [English, Hindi, Punjabi], or one string for all three. */
    private function pick(array|string $text, string $lang): string
    {
        return is_string($text) ? $text : (string) ($text[['en' => 0, 'hi' => 1, 'pa' => 2][$lang]] ?? $text[0]);
    }
}
