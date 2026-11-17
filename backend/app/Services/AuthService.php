<?php

namespace App\Services;

use App\Exceptions\DomainConflictException;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

class AuthService
{
    /**
     * Authenticate user and issue a Sanctum personal access token.
     *
     * @return array{token: string, token_type: string, user: User}
     */
    public function login(string $email, string $password, string $deviceName = 'haulora-spa'): array
    {
        $user = User::with('roles', 'permissions')
            ->where('email', strtolower(trim($email)))
            ->first();

        if (! $user || ! Hash::check($password, $user->password)) {
            throw new DomainConflictException(
                message: 'The provided credentials are incorrect.',
                errors: ['email' => ['Invalid email or password.']],
                statusCode: 401,
                errorCode: 'INVALID_CREDENTIALS',
            );
        }

        $token = $user->createToken($deviceName)->plainTextToken;

        activity('auth')
            ->causedBy($user)
            ->performedOn($user)
            ->withProperties(['device' => $deviceName])
            ->log('User signed in');

        return [
            'token' => $token,
            'token_type' => 'Bearer',
            'user' => $user,
        ];
    }

    public function logout(User $user): void
    {
        $currentToken = $user->currentAccessToken();

        if ($currentToken !== null && method_exists($currentToken, 'delete')) {
            $currentToken->delete();
        }

        activity('auth')
            ->causedBy($user)
            ->performedOn($user)
            ->log('User signed out');
    }

    public function sendPasswordResetLink(string $email): string
    {
        $status = Password::sendResetLink(['email' => strtolower(trim($email))]);

        return __($status);
    }

    public function resetPassword(array $credentials): string
    {
        $status = Password::reset($credentials, function (User $user, string $password): void {
            $user->forceFill([
                'password' => Hash::make($password),
                'remember_token' => Str::random(60),
            ])->save();

            $user->tokens()->delete();
        });

        if ($status !== Password::PASSWORD_RESET) {
            throw new DomainConflictException(
                message: __($status),
                errors: ['email' => [__($status)]],
                statusCode: 422,
                errorCode: 'PASSWORD_RESET_FAILED',
            );
        }

        return __($status);
    }
}
