//! Dual Korean Number System (Sino-Korean & Native Korean) + Reverse Parser

pub fn sino_digit(d: u64) -> &'static str {
    match d {
        0 => "영",
        1 => "일",
        2 => "이",
        3 => "삼",
        4 => "사",
        5 => "오",
        6 => "육",
        7 => "칠",
        8 => "팔",
        9 => "구",
        10 => "십",
        20 => "이십",
        30 => "삼십",
        40 => "사십",
        50 => "오십",
        100 => "백",
        1000 => "천",
        10000 => "만",
        100000 => "십만",
        1000000 => "백만",
        _ => "",
    }
}

pub fn native_exact(n: u32) -> Option<&'static str> {
    match n {
        0 => Some("영"),
        1 => Some("하나"),
        2 => Some("둘"),
        3 => Some("셋"),
        4 => Some("넷"),
        5 => Some("다섯"),
        6 => Some("여섯"),
        7 => Some("일곱"),
        8 => Some("여덟"),
        9 => Some("아홉"),
        10 => Some("열"),
        20 => Some("스물"),
        30 => Some("서른"),
        40 => Some("마흔"),
        50 => Some("쉰"),
        60 => Some("예순"),
        70 => Some("일흔"),
        80 => Some("여든"),
        90 => Some("아흔"),
        100 => Some("백"),
        _ => None,
    }
}

/// Converts a non-negative integer to Sino-Korean (한자어 수사: 일, 이, 삼... 만).
/// Matches `toSinoKorean` in `src/types.ts` 100%.
pub fn to_sino_korean(num: u64) -> String {
    if num == 0 {
        return "영".to_string();
    }

    let mut result = String::new();
    let man = num / 10_000;
    let mut remainder = num % 10_000;

    if man > 0 {
        if man > 1 {
            result.push_str(&to_sino_korean(man));
        }
        result.push('만');
    }

    let chun = remainder / 1_000;
    remainder %= 1_000;
    if chun > 0 {
        if chun > 1 {
            result.push_str(sino_digit(chun));
        }
        result.push('천');
    }

    let baek = remainder / 100;
    remainder %= 100;
    if baek > 0 {
        if baek > 1 {
            result.push_str(sino_digit(baek));
        }
        result.push('백');
    }

    let sip = remainder / 10;
    remainder %= 10;
    if sip > 0 {
        if sip > 1 {
            result.push_str(sino_digit(sip));
        }
        result.push('십');
    }

    if remainder > 0 {
        result.push_str(sino_digit(remainder));
    }

    result
}

/// Converts a number (0..=100) to Native Korean (고유어 수사: 하나, 둘, 셋... 아흔아홉).
/// Matches `toNativeKorean` in `src/types.ts` 100%.
pub fn to_native_korean(num: u32) -> String {
    if let Some(exact) = native_exact(num) {
        return exact.to_string();
    }

    let tens = (num / 10) * 10;
    let ones = num % 10;

    if tens > 0 && ones > 0 {
        if let (Some(t_str), Some(o_str)) = (native_exact(tens), native_exact(ones)) {
            return format!("{t_str}{o_str}");
        }
    }

    num.to_string()
}

/// Reverse parser from Korean numeral string (or digits) to integer quantity.
/// Supports Native counter forms (`한`, `두`, `세`, `네`, `스무`), full Native (`하나`..`백`),
/// Sino-Korean (`일`..`백`), and Arabic digits.
pub fn parse_korean_quantity(qty_str: &str, use_sino: bool) -> Option<u32> {
    let trimmed = qty_str.trim();
    if trimmed.is_empty() {
        return None;
    }

    if let Ok(parsed) = trimmed.parse::<u32>() {
        if parsed > 0 {
            return Some(parsed);
        }
    }

    if use_sino {
        for n in 1..=100u64 {
            if to_sino_korean(n) == trimmed {
                return Some(n as u32);
            }
        }
        match trimmed {
            "백" => Some(100),
            "천" => Some(1000),
            "만" => Some(10000),
            "십만" => Some(100000),
            "백만" => Some(1000000),
            _ => None,
        }
    } else {
        match trimmed {
            "한" => return Some(1),
            "두" => return Some(2),
            "세" => return Some(3),
            "네" => return Some(4),
            "스무" => return Some(20),
            _ => {}
        }
        for n in 1..=100u32 {
            if to_native_korean(n) == trimmed {
                return Some(n);
            }
            if let Some(tens_prefix) = native_exact((n / 10) * 10) {
                let tens_counter = if (n / 10) * 10 == 20 {
                    "스무"
                } else {
                    tens_prefix
                };
                let ones_counter = match n % 10 {
                    1 => Some("한"),
                    2 => Some("두"),
                    3 => Some("세"),
                    4 => Some("네"),
                    _ => native_exact(n % 10),
                };
                if n > 10 && n % 10 != 0 {
                    if let Some(oc) = ones_counter {
                        if format!("{tens_counter}{oc}") == trimmed {
                            return Some(n);
                        }
                    }
                }
            }
        }
        None
    }
}

pub fn format_korean_time(minutes: u32) -> String {
    let h = (minutes / 60) % 24;
    let m = minutes % 60;
    let display_h = if h == 0 {
        12
    } else if h > 12 {
        h - 12
    } else {
        h
    };
    let hour_native = to_native_korean(display_h);
    let minute_sino = to_sino_korean(m as u64);
    format!("{hour_native} 시 {minute_sino} 분")
}

pub fn format_korean_time_with_hint(minutes: u32) -> String {
    let h = (minutes / 60) % 24;
    let m = minutes % 60;
    let display_h = if h == 0 {
        12
    } else if h > 12 {
        h - 12
    } else {
        h
    };
    let hour_native = to_native_korean(display_h);
    let minute_sino = to_sino_korean(m as u64);
    format!("{display_h}:{m:02} (Native Hour: {hour_native} 시 / Sino Minute: {minute_sino} 분)")
}
