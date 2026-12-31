<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    /**
     * A basic test example.
     */
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response->assertStatus(200);
    }

    /** The live server copies this file to .env when it starts; one bad line stops the whole site. */
    public function test_the_example_settings_file_can_be_read(): void
    {
        $this->assertSame('AB Study Hub', \Dotenv\Dotenv::parse(file_get_contents(base_path('.env.example')))['APP_NAME']);
    }
}
