import { createHash } from "node:crypto";
import path from "node:path";
import { readProjectFile } from "./workspace-guard.js";

export type IngestType = "rules" | "requirements" | "docs" | "course";

export interface DocumentSection {
  title: string;
  content: string;
  start_line: number;
}

export interface IngestedDocument {
  source_file: string;
  type: IngestType;
  text: string;
  content_hash: string;
  sections: DocumentSection[];
}

export function isIngestType(value: string): value is IngestType {
  return ["rules", "requirements", "docs", "course"].includes(value);
}

export async function ingestDocument(file: string, type: IngestType, root = process.cwd()): Promise<IngestedDocument> {
  const extension = path.extname(file).toLowerCase();
  if (extension === ".pdf") {
    throw new Error("PDF extraction is experimental in v0.2.0 and not enabled without a safe text extractor.");
  }
  const source = await readProjectFile(file, root);
  const raw = source.content.toString("utf8");
  const text = extension === ".json" ? JSON.stringify(JSON.parse(raw), null, 2) : raw;
  return {
    source_file: source.relative,
    type,
    text,
    content_hash: createHash("sha256").update(text).digest("hex"),
    sections: splitSections(text)
  };
}

function splitSections(text: string): DocumentSection[] {
  const lines = text.split(/\r?\n/);
  const sections: DocumentSection[] = [];
  let current: DocumentSection = { title: "Document", content: "", start_line: 1 };
  lines.forEach((line, index) => {
    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      if (current.content.trim().length > 0 || sections.length === 0) {
        sections.push(current);
      }
      current = { title: heading[2]?.trim() ?? "Untitled", content: "", start_line: index + 1 };
    } else {
      current.content += `${line}\n`;
    }
  });
  if (current.content.trim().length > 0) {
    sections.push(current);
  }
  return sections.filter((section) => section.content.trim().length > 0);
}
