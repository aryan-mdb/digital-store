<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateUserRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'role' => ['sometimes', 'required', 'in:admin,basic_user'],
            'staff_roles' => ['sometimes', 'nullable', 'array'],
            'staff_roles.*' => ['string', 'exists:roles,name'],
            'status' => ['sometimes', 'required', 'in:active,inactive,blocked'],
        ];
    }
}
