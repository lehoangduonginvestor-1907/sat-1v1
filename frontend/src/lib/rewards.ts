import type { RecordSummary } from './storage';
import { logStudy, type ExtendedEvent } from './streak';
import { DAILY_GOAL_GEMS, LESSON_CHECK_GEMS, LESSON_DONE_GEMS, MATCH_GEMS, QUESTION_GEMS, earn, milestoneGems, type Earning } from './wallet';

// Nối việc học với streak + gem. Gem chỉ thưởng cho công sức thật:
// - mỗi câu chỉ được thưởng một lần, lúc lần đầu làm đúng (kể cả sửa câu từng sai), nặng hơn với câu khó;
// - làm lại câu đã đúng, trả lời sai: không có gem (nhưng vẫn tính vào streak);
// - thưởng thêm khi giữ chuỗi trong ngày và ở các mốc streak; bài học/trận đấu chỉ thưởng một lần.

function streakBonus(ev: ExtendedEvent | null): Earning[] {
  if (!ev) return [];
  const out: Earning[] = [{ amount: DAILY_GOAL_GEMS, label: 'Daily goal', key: `daily:${ev.day}` }];
  if (ev.milestone) out.push({ amount: milestoneGems(ev.streak), label: `${ev.streak}-day streak`, key: `milestone:${ev.day}` });
  return out;
}

// Sau khi chấm câu luyện tập (recordResults)
export function rewardAnswers(rec: RecordSummary) {
  const ev = logStudy(rec.answered);
  const gems = rec.newlyCorrect.reduce((sum, d) => sum + (QUESTION_GEMS[d] ?? 2), 0);
  earn([
    ...(gems ? [{ amount: gems, label: 'New correct answers' }] : []),
    ...streakBonus(ev),
  ]);
}

// Câu hỏi nhanh trong bài học (chỉ lần trả lời đầu tiên)
export function rewardLessonCheck(correct: boolean) {
  const ev = logStudy(1);
  earn([...(correct ? [{ amount: LESSON_CHECK_GEMS, label: 'Lesson checks' }] : []), ...streakBonus(ev)]);
}

// Làm xong phần luyện tập cuối bài học (một lần cho mỗi bài)
export function rewardLessonDone(key: string) {
  earn([{ amount: LESSON_DONE_GEMS, label: 'Lesson completed', key: `lesson:${key}` }]);
}

// Trận 1v1 vừa xong. id chống tính trùng khi server gửi lại kết quả lúc tải lại trang.
export function rewardMatch(answered: number, outcome: 'win' | 'draw' | 'loss' | null, id: string) {
  const ev = logStudy(answered, id);
  const label = outcome === 'win' ? '1v1 win' : outcome === 'draw' ? '1v1 draw' : '1v1 match';
  earn([
    ...(outcome && answered > 0 ? [{ amount: MATCH_GEMS[outcome], label, key: id }] : []),
    ...streakBonus(ev),
  ]);
}
