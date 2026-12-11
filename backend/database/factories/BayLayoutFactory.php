<?php

namespace Database\Factories;

use App\Models\Bay;
use App\Models\BayLayout;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<BayLayout>
 */
class BayLayoutFactory extends Factory
{
    public function definition(): array
    {
        return [
            'public_id' => (string) Str::ulid(),
            'name' => 'Standard 15-Bay Trailer (3x5)',
            'rows' => 3,
            'cols' => 5,
        ];
    }

    public function withBays(float $maxWeightKg = 2200.0): static
    {
        return $this->afterCreating(function (BayLayout $layout) use ($maxWeightKg): void {
            $rowLabels = ['A', 'B', 'C', 'D', 'E'];
            for ($r = 1; $r <= $layout->rows; $r++) {
                $prefix = $rowLabels[$r - 1] ?? 'R'.$r;
                for ($c = 1; $c <= $layout->cols; $c++) {
                    Bay::create([
                        'bay_layout_id' => $layout->id,
                        'code' => $prefix.$c,
                        'row' => $r,
                        'col' => $c,
                        'max_weight_kg' => $maxWeightKg,
                    ]);
                }
            }
        });
    }
}
