import type { Paragraph } from "../../utils/textProcessing";
import { WaterRemovalLevel } from "../../adapters/waterRemoval";
import type { ParagraphScore } from "../../adapters/waterRemoval";

/**
 * 段落 + 去水评分结果。
 * 注意：score 存的是 scoreParagraphs 返回的 ParagraphScore 对象（不是数字），
 * 这是原实现的真实数据结构。
 */
export interface ScoredParagraph extends Paragraph {
  score?: ParagraphScore;
  visible?: boolean;
}

/**
 * 章节：与 utils/textProcessing 的 Chapter 结构一致，
 * 只是 paragraphs 允许带 score / visible（去水处理后写入）。
 */
export interface ReaderChapter {
  id: number;
  title: string;
  content: string;
  paragraphs: ScoredParagraph[];
}

/** 去水强度档位 key（'LIGHT' | 'MEDIUM' | 'HEAVY' | 'EXTREME'） */
export type WaterRemovalLevelKey = keyof typeof WaterRemovalLevel;

export interface RemovalStats {
  originalParagraphs: number;
  keptParagraphs: number;
  removedParagraphs: number;
  originalWords: number;
  keptWords: number;
  removedWords: number;
  removalRate: number;
}

export interface BatchProgress {
  total: number;
  processed: number;
  currentChapter: string;
}

export type ReadMode = "normal" | "original";
