import { writeFileSync, mkdirSync, existsSync } from "fs";
import { join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const OUTPUT_DIR = join(ROOT, "eval-datasets");

function ensureDir(dir: string) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

function jsonl(rows: object[]): string {
  return rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
}

const SAMPLE_STL_TIMER = `FUNCTION_BLOCK FB10
TITLE = Timer Control
VAR_INPUT
  Start : BOOL;
  StopTime : S5TIME;
END_VAR
VAR
  TimerBit : BOOL;
END_VAR
BEGIN
NETWORK
TITLE = Timer Network
  A     #Start
  L     #StopTime
  SD    T1
  A     T1
  =     #TimerBit
END_FUNCTION_BLOCK`;

const SAMPLE_STL_COUNTER = `FUNCTION_BLOCK FB20
TITLE = Counter Control
VAR_INPUT
  CountUp : BOOL;
  CountDown : BOOL;
  SetValue : INT;
END_VAR
VAR
  CounterVal : INT;
END_VAR
BEGIN
NETWORK
TITLE = Counter Network
  A     #CountUp
  CU    C1
  A     #CountDown
  CD    C1
  L     C1
  T     #CounterVal
END_FUNCTION_BLOCK`;

const SAMPLE_STL_LOGIC = `FUNCTION_BLOCK FB30
TITLE = Logic Block
VAR_INPUT
  Sensor1 : BOOL;
  Sensor2 : BOOL;
  Enable  : BOOL;
END_VAR
VAR_OUTPUT
  Motor : BOOL;
  Alarm : BOOL;
END_VAR
BEGIN
NETWORK
TITLE = Motor Control
  A     #Enable
  A(
  O     #Sensor1
  O     #Sensor2
  )
  =     #Motor
NETWORK
TITLE = Alarm Logic
  AN    #Sensor1
  AN    #Sensor2
  A     #Enable
  =     #Alarm
END_FUNCTION_BLOCK`;

const SAMPLE_SCL_TIMER_CORRECT = `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  TimerBit : Bool;
  Timer1_inst : TON;
END_VAR
BEGIN
  #Timer1_inst(IN := #Start, PT := #StopTime);
  #TimerBit := #Timer1_inst.Q;
END_FUNCTION_BLOCK`;

const SAMPLE_SCL_TIMER_BROKEN_MARKDOWN = "```scl\n" + SAMPLE_SCL_TIMER_CORRECT + "\n```";

const SAMPLE_SCL_TIMER_BROKEN_STL_LEAK = `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  TimerBit : Bool;
  Timer1_inst : TON;
END_VAR
BEGIN
  A     #Start
  L     #StopTime
  #Timer1_inst(IN := #Start, PT := #StopTime);
  #TimerBit := #Timer1_inst.Q;
END_FUNCTION_BLOCK`;

const SAMPLE_SCL_TIMER_BROKEN_LEGACY = `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : S5TIME;
END_VAR
VAR
  TimerBit : Bool;
END_VAR
BEGIN
  S_ODT(T_NO := T1, S := #Start, TV := #StopTime, Q => #TimerBit);
END_FUNCTION_BLOCK`;

const SAMPLE_SCL_PRE_EDIT = `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  TimerBit : Bool;
  Timer1_inst : TON;
END_VAR
BEGIN
  #Timer1_inst(IN := #Start, PT := #StopTime);
  #TimerBit := #Timer1_inst.Q;
END_FUNCTION_BLOCK`;

const SAMPLE_SCL_POST_EDIT_TOF = `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  TimerBit : Bool;
  Timer1_inst : TOF;
END_VAR
BEGIN
  #Timer1_inst(IN := #Start, PT := #StopTime);
  #TimerBit := #Timer1_inst.Q;
END_FUNCTION_BLOCK`;

function generateTranslatorRows(): object[] {
  return [
    {
      id: "txl_001",
      dataset: "translator",
      prompt_id: "translator_prompt2_300_1500",
      source_cpu: "s7-300",
      target_cpu: "s7-1500",
      stl_input: SAMPLE_STL_TIMER,
      symbol_table_json: JSON.stringify({ "T1": { name: "Timer1", type: "TIMER" } }),
      db_structures_json: "[]",
      issues_json: JSON.stringify([{ code: "S5T_TIMER", severity: "WARN", anchor: { type: "timer", ref: "T1" }, message: "S5 timer T1 must be converted to IEC TON/TOF/TP" }]),
      comment_prefs: { H: true, Q: true, W: false, S: false },
      expected_scl: SAMPLE_SCL_TIMER_CORRECT,
      expected_properties: {
        no_stl_leak: true,
        no_markdown_fence: true,
        iec_timers_only: true,
        no_s5t_literals: true,
        comment_policy_respected: true,
      },
    },
    {
      id: "txl_002",
      dataset: "translator",
      prompt_id: "translator_prompt1_300_1500",
      source_cpu: "s7-300",
      target_cpu: "s7-1500",
      stl_input: SAMPLE_STL_COUNTER,
      symbol_table_json: "{}",
      db_structures_json: "[]",
      issues_json: "[]",
      comment_prefs: { H: false, Q: false, W: false, S: false },
      expected_scl: `FUNCTION_BLOCK "FB20"
TITLE = 'Counter Control'
VAR_INPUT
  CountUp : Bool;
  CountDown : Bool;
  SetValue : Int;
END_VAR
VAR
  CounterVal : Int;
  Counter1_CU : CTU;
  Counter1_CD : CTD;
END_VAR
BEGIN
  #Counter1_CU(CU := #CountUp, PV := #SetValue);
  #Counter1_CD(CD := #CountDown, PV := #SetValue);
  #CounterVal := #Counter1_CU.CV;
END_FUNCTION_BLOCK`,
      expected_properties: {
        no_stl_leak: true,
        no_markdown_fence: true,
        iec_counters_only: true,
        no_comments_when_all_off: true,
      },
    },
    {
      id: "txl_003",
      dataset: "translator",
      prompt_id: "translator_prompt2_400_1200",
      source_cpu: "s7-400",
      target_cpu: "s7-1200",
      stl_input: SAMPLE_STL_LOGIC,
      symbol_table_json: JSON.stringify({
        "I0.0": { name: "Sensor1", type: "BOOL" },
        "I0.1": { name: "Sensor2", type: "BOOL" },
        "I0.2": { name: "Enable", type: "BOOL" },
        "Q0.0": { name: "Motor", type: "BOOL" },
        "Q0.1": { name: "Alarm", type: "BOOL" },
      }),
      db_structures_json: "[]",
      issues_json: "[]",
      comment_prefs: { H: true, Q: false, W: true, S: true },
      expected_scl: `FUNCTION_BLOCK "FB30"
TITLE = 'Logic Block'
VAR_INPUT
  Sensor1 : Bool;
  Sensor2 : Bool;
  Enable : Bool;
END_VAR
VAR_OUTPUT
  Motor : Bool;
  Alarm : Bool;
END_VAR
BEGIN
  // === Motor Control ===
  #Motor := #Enable AND (#Sensor1 OR #Sensor2);
  // STL: A #Enable / A( / O #Sensor1 / O #Sensor2 / ) / = #Motor
  // ! WARN: Verify OR-before-AND grouping matches original RLO chain
  #Alarm := #Enable AND NOT #Sensor1 AND NOT #Sensor2;
END_FUNCTION_BLOCK`,
      expected_properties: {
        no_stl_leak: true,
        no_markdown_fence: true,
        rlo_grouping_correct: true,
        comment_policy_respected: true,
      },
    },
  ];
}

function generateRepairRows(): object[] {
  return [
    {
      id: "rep_001",
      dataset: "repair",
      repair_type: "deterministic",
      prompt_id: "deterministic_repair",
      original_stl: SAMPLE_STL_TIMER,
      broken_scl: SAMPLE_SCL_TIMER_BROKEN_MARKDOWN,
      deterministic_report_json: JSON.stringify({
        errors: [{ code: "MARKDOWN_FENCE", severity: "ERROR", message: "Output contains markdown code fence" }],
        warnings: [],
      }),
      comment_policy_json: JSON.stringify({ mode: "selective", H: true, Q: true, W: false, S: false }),
      expected_scl: SAMPLE_SCL_TIMER_CORRECT,
      expected_errors_fixed: ["MARKDOWN_FENCE"],
      expected_no_new_errors: true,
    },
    {
      id: "rep_002",
      dataset: "repair",
      repair_type: "deterministic",
      prompt_id: "deterministic_repair",
      original_stl: SAMPLE_STL_TIMER,
      broken_scl: SAMPLE_SCL_TIMER_BROKEN_STL_LEAK,
      deterministic_report_json: JSON.stringify({
        errors: [{ code: "STL_LEAK", severity: "ERROR", message: "STL mnemonics found in SCL output", details: ["A     #Start", "L     #StopTime"] }],
        warnings: [],
      }),
      comment_policy_json: JSON.stringify({ mode: "selective", H: true, Q: false, W: false, S: false }),
      expected_scl: SAMPLE_SCL_TIMER_CORRECT,
      expected_errors_fixed: ["STL_LEAK"],
      expected_no_new_errors: true,
    },
    {
      id: "rep_003",
      dataset: "repair",
      repair_type: "deterministic",
      prompt_id: "deterministic_repair",
      original_stl: SAMPLE_STL_TIMER,
      broken_scl: SAMPLE_SCL_TIMER_BROKEN_LEGACY,
      deterministic_report_json: JSON.stringify({
        errors: [
          { code: "FORBIDDEN_LEGACY_TIMER", severity: "ERROR", message: "Legacy timer S_ODT used instead of IEC timer" },
          { code: "S5T_LITERAL_IN_SCL", severity: "ERROR", message: "S5TIME type found in SCL output" },
        ],
        warnings: [],
      }),
      comment_policy_json: JSON.stringify({ mode: "no_comments" }),
      expected_scl: SAMPLE_SCL_TIMER_CORRECT,
      expected_errors_fixed: ["FORBIDDEN_LEGACY_TIMER", "S5T_LITERAL_IN_SCL"],
      expected_no_new_errors: true,
    },
  ];
}

function generateEditRepairRows(): object[] {
  return [
    {
      id: "edt_001",
      dataset: "edit-repair",
      prompt_id: "incremental_update_scl",
      pre_edit_scl: SAMPLE_SCL_PRE_EDIT,
      change_request: "Change Timer1 from TON to TOF",
      symbol_table_json: "{}",
      target_cpu: "s7-1500",
      expected_post_edit_scl: SAMPLE_SCL_POST_EDIT_TOF,
      expected_fingerprint_patterns: ["TOF", "Timer1_inst"],
      expected_edit_preserved_after_repair: true,
    },
    {
      id: "edt_002",
      dataset: "edit-repair",
      prompt_id: "incremental_update_scl",
      pre_edit_scl: SAMPLE_SCL_PRE_EDIT,
      change_request: "Rename TimerBit to MotorRunning",
      symbol_table_json: "{}",
      target_cpu: "s7-1500",
      expected_post_edit_scl: `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  MotorRunning : Bool;
  Timer1_inst : TON;
END_VAR
BEGIN
  #Timer1_inst(IN := #Start, PT := #StopTime);
  #MotorRunning := #Timer1_inst.Q;
END_FUNCTION_BLOCK`,
      expected_fingerprint_patterns: ["MotorRunning"],
      expected_edit_preserved_after_repair: true,
    },
    {
      id: "edt_003",
      dataset: "edit-repair",
      prompt_id: "incremental_update_scl",
      pre_edit_scl: SAMPLE_SCL_PRE_EDIT,
      change_request: "Add a 2-second delay before starting the timer",
      symbol_table_json: "{}",
      target_cpu: "s7-1200",
      expected_post_edit_scl: `FUNCTION_BLOCK "FB10"
TITLE = 'Timer Control'
VAR_INPUT
  Start : Bool;
  StopTime : Time;
END_VAR
VAR
  TimerBit : Bool;
  Timer1_inst : TON;
  DelayTimer : TON;
  DelayDone : Bool;
END_VAR
BEGIN
  #DelayTimer(IN := #Start, PT := T#2s);
  #DelayDone := #DelayTimer.Q;
  #Timer1_inst(IN := #DelayDone, PT := #StopTime);
  #TimerBit := #Timer1_inst.Q;
END_FUNCTION_BLOCK`,
      expected_fingerprint_patterns: ["T#2s", "delay", "TON"],
      expected_edit_preserved_after_repair: true,
    },
  ];
}

function main() {
  console.log("PLCFlow Eval Row Generator");
  console.log("=========================\n");

  ensureDir(OUTPUT_DIR);

  const translatorRows = generateTranslatorRows();
  const repairRows = generateRepairRows();
  const editRepairRows = generateEditRepairRows();

  writeFileSync(join(OUTPUT_DIR, "translator.jsonl"), jsonl(translatorRows));
  writeFileSync(join(OUTPUT_DIR, "repair.jsonl"), jsonl(repairRows));
  writeFileSync(join(OUTPUT_DIR, "edit-repair.jsonl"), jsonl(editRepairRows));

  console.log(`Generated ${translatorRows.length} translator rows   → eval-datasets/translator.jsonl`);
  console.log(`Generated ${repairRows.length} repair rows       → eval-datasets/repair.jsonl`);
  console.log(`Generated ${editRepairRows.length} edit-repair rows  → eval-datasets/edit-repair.jsonl`);

  console.log("\n--- Example Row: translator ---");
  console.log(JSON.stringify(translatorRows[0], null, 2));

  console.log("\n--- Example Row: repair ---");
  console.log(JSON.stringify(repairRows[0], null, 2));

  console.log("\n--- Example Row: edit-repair ---");
  console.log(JSON.stringify(editRepairRows[0], null, 2));

  console.log(`\nTotal: ${translatorRows.length + repairRows.length + editRepairRows.length} rows across 3 datasets`);
}

main();
