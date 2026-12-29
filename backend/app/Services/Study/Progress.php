<?php

namespace App\Services\Study;

use App\Models\User;
use App\Models\XpEvent;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/** Experience points and study streaks. Days follow Indian time, where the students are. */
class Progress
{
    public const TZ = 'Asia/Kolkata';

    public static function today(): CarbonImmutable
    {
        return CarbonImmutable::now(self::TZ)->startOfDay();
    }

    /** Awards points once per (reason, ref), so repeating an action cannot farm XP. */
    public function award(User $user, int $points, string $reason, string $ref): void
    {
        if ($points > 0) {
            XpEvent::firstOrCreate(['user_id' => $user->id, 'reason' => $reason, 'ref' => $ref], ['points' => $points]);
        }
        $this->studied($user);
    }

    public function revoke(User $user, string $reason, string $ref): void
    {
        XpEvent::where(['user_id' => $user->id, 'reason' => $reason, 'ref' => $ref])->delete();
    }

    public function studied(User $user): void
    {
        DB::table('study_days')->insertOrIgnore(['user_id' => $user->id, 'day' => self::today()->toDateString()]);
    }

    /** Consecutive study days ending today, or yesterday if today has not started yet. */
    public function streak(User $user): int
    {
        $days = DB::table('study_days')->where('user_id', $user->id)->orderByDesc('day')->limit(400)
            ->pluck('day')->map(fn ($d) => substr((string) $d, 0, 10))->flip();
        $day = self::today();

        if (! $days->has($day->toDateString())) {
            $day = $day->subDay();
        }

        for ($n = 0; $days->has($day->toDateString()); $n++) {
            $day = $day->subDay();
        }

        return $n;
    }
}
