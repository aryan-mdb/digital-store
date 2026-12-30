<?php

namespace App\Services\Ai;

use Anthropic\Client;
use Anthropic\Core\Exceptions\APIConnectionException;
use Anthropic\Core\Exceptions\APIStatusException;
use Anthropic\Lib\Streaming\MessageAccumulator;
use App\Models\Setting;
use GuzzleHttp\Client as Http;

/** Asks Claude for an answer in a fixed JSON shape. The key comes from the server environment or the admin panel. */
class Claude
{
    private const MODEL = 'claude-opus-5-6';

    public function ready(): bool
    {
        return (bool) $this->key();
    }

    /** Null when the key works, else what to tell the admin. */
    public function problemWithKey(string $key): ?string
    {
        try {
            $this->client($key)->models->retrieve(self::MODEL);

            return null;
        } catch (APIStatusException|APIConnectionException $e) {
            return $this->explain($e);
        }
    }

    /** @throws AiProblem with a message fit for the admin */
    public function json(string $system, string $prompt, array $schema, int $maxTokens = 32000, string $effort = 'medium'): array
    {
        if (! $key = $this->key()) {
            throw new AiProblem('Add your AI key first.');
        }
        try {
            $stream = $this->client($key)->beta->messages->createStream(
                maxTokens: $maxTokens,
                messages: [['role' => 'user', 'content' => $prompt]],
                model: self::MODEL,
                system: $system,
                outputConfig: ['effort' => $effort, 'format' => ['type' => 'json_schema', 'schema' => $schema]],
                fallbacks: 'default', // another Claude model answers if a harmless exam question is declined by mistake
                betas: ['server-side-fallback-2026-07-01'],
            );
            $reply = MessageAccumulator::forBetaMessages();
            foreach ($stream as $event) {
                $reply->accumulate($event);
            }
        } catch (APIStatusException|APIConnectionException $e) {
            report($e);
            throw new AiProblem($this->explain($e));
        }
        if (! $reply->isComplete()) {
            throw new AiProblem('The AI stopped before it finished. Please try again.');
        }
        $message = $reply->message();
        $reason = $message->stopReason instanceof \BackedEnum ? $message->stopReason->value : $message->stopReason;
        if ($reason !== 'end_turn') {
            throw new AiProblem(match ($reason) {
                'refusal' => 'The AI did not want to write about this topic. Try different words.',
                'max_tokens' => 'This was too long for one go. Ask for fewer questions or a smaller topic.',
                default => 'The AI gave an incomplete answer. Please try again.',
            });
        }
        $text = null;
        foreach ($message->content as $block) {
            $text = $block->type === 'text' ? $block->text : $text;
        }
        $data = json_decode((string) $text, true);

        return is_array($data) ? $data : throw new AiProblem('The AI gave an answer that could not be read. Please try again.');
    }

    private function key(): ?string
    {
        return config('services.anthropic.key') ?: Setting::secret('ai_key');
    }

    protected function client(string $key): Client
    {
        return new Client(apiKey: $key, requestOptions: [
            'transporter' => new Http(['timeout' => 30, 'connect_timeout' => 10]),
            'streamingTransporter' => new Http(['timeout' => 0, 'connect_timeout' => 10, 'read_timeout' => 180, 'stream' => true]),
            'maxRetries' => 2,
        ]);
    }

    private function explain(\Throwable $e): string
    {
        $status = $e instanceof APIStatusException ? $e->status : 0;

        return match (true) {
            $status === 401 || $status === 403 => 'The AI key was not accepted. Copy it again from the Claude Console.',
            $status === 429 => 'The AI is busy or your limit is reached. Try again in a few minutes.',
            $status === 402 || ($status === 400 && str_contains(strtolower($e->getMessage()), 'credit')) => 'There is no credit left on the AI account. Add credit in the Claude Console.',
            $status >= 500 || $status === 0 => 'The AI could not be reached. Try again in a few minutes.',
            default => 'The AI could not do this. Please try again or change the topic.',
        };
    }
}
