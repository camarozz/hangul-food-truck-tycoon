use kbite_core::models::GameData;
use kbite_core::simulator::run_all_archetypes_benchmark;

const GAMEDATA_JSON: &str = include_str!("../../../public/data/gamedata.json");

fn main() {
    let args: Vec<String> = std::env::args().collect();
    let mut runs = 200u32;
    let mut days = 30u32;

    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--runs" if i + 1 < args.len() => {
                runs = args[i + 1].parse().unwrap_or(200);
                i += 2;
            }
            "--days" if i + 1 < args.len() => {
                days = args[i + 1].parse().unwrap_or(30);
                i += 2;
            }
            _ => {
                i += 1;
            }
        }
    }

    let data = GameData::from_json_str(GAMEDATA_JSON).expect("gamedata.json must be valid");
    let reports = run_all_archetypes_benchmark(&data, runs, days);

    println!("==========================================================================");
    println!(
        "📊 K-BITE TYCOON — MONTE CARLO ECONOMY SIMULATOR ({} RUNS × {} DAYS)",
        runs, days
    );
    println!("==========================================================================");
    println!(
        "| {:<12} | {:>10} | {:>11} | {:>10} | {:>14} | {:>8} |",
        "Archetype", "Survival%", "Day9 Rent%", "BankLoan%", "Avg Final ₩", "Avg REP"
    );
    println!(
        "|--------------|------------|-------------|------------|----------------|----------|"
    );
    for r in &reports {
        println!(
            "| {:<12} | {:>9.1}% | {:>10.1}% | {:>9.1}% | {:>13}₩ | {:>8} |",
            format!("{:?}", r.archetype),
            r.survival_rate_pct,
            r.day9_rent_paid_rate_pct,
            r.bank_loan_rate_pct,
            r.avg_final_money,
            r.avg_final_reputation
        );
    }
    println!("==========================================================================");
}
