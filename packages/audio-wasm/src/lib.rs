use wasm_bindgen::prelude::*;

const SILENCE_AMPLITUDE: f64 = 0.01;

fn metrics(samples: &[f32]) -> [f64; 3] {
    let mut squared_sum = 0.0;
    let mut silent = 0;
    let mut finite = 0;

    for sample in samples.iter().copied().filter(|sample| sample.is_finite()) {
        let amplitude = f64::from(sample);
        squared_sum += amplitude * amplitude;
        silent += usize::from(amplitude.abs() <= SILENCE_AMPLITUDE);
        finite += 1;
    }

    if finite == 0 {
        return [0.0, 1.0, 0.0];
    }
    let count = finite as f64;
    [(squared_sum / count).sqrt(), silent as f64 / count, count]
}

#[wasm_bindgen]
pub fn rms(samples: &[f32]) -> f64 {
    metrics(samples)[0]
}

#[wasm_bindgen]
pub fn silence_ratio(samples: &[f32]) -> f64 {
    metrics(samples)[1]
}

/// Compute both indicators with one JavaScript-to-Wasm copy of the PCM.
#[wasm_bindgen]
pub fn analyze_pcm(samples: &[f32]) -> Box<[f64]> {
    Box::new(metrics(samples))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn computes_rms_and_silence_proportion() {
        let pcm = [0.5, -0.5, 0.0, 0.0];
        assert!((rms(&pcm) - 0.125_f64.sqrt()).abs() < 1e-12);
        assert_eq!(silence_ratio(&pcm), 0.5);
        assert_eq!(metrics(&[0.01, -0.01, 0.02])[1], 2.0 / 3.0);
    }

    #[test]
    fn distinguishes_silence_from_missing_pcm_and_ignores_nonfinite_samples() {
        assert_eq!(metrics(&[0.0; 3]), [0.0, 1.0, 3.0]);
        assert_eq!(metrics(&[]), [0.0, 1.0, 0.0]);
        assert_eq!(
            metrics(&[f32::NAN, f32::INFINITY, f32::NEG_INFINITY]),
            [0.0, 1.0, 0.0]
        );
        assert_eq!(metrics(&[f32::NAN, -0.5]), [0.5, 0.0, 1.0]);
    }
}
