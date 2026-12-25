import { describe, expect, it } from "vitest";
import { retrieveDocumentMemory } from "../src/document-memory.js";

const filler = "普通段落。".repeat(400);

describe("文档记忆", () => {
  it("无来源时返回空集，按来源标识合并系统与会话正文", () => {
    expect(retrieveDocumentMemory({ query: "test" })).toEqual([]);
    const first = { id: "a", content: "原文\n第二行" };
    const second = { id: "b", content: "session notes" };
    expect(retrieveDocumentMemory({
      query: "test",
      systemDocuments: [first],
      sessionDocuments: [{ id: "a", content: "duplicate" }, { id: "empty", content: " " }, second],
    })).toEqual([first, second]);
  });

  it("单份长文保留首页，并将中英文命中片段按原文顺序放回，省略处可辨认", () => {
    const content = `开篇说明。\n${filler}茉莉花茶产自福州。\n${filler}TEAPOT teapot 银壶。`;
    const [result] = retrieveDocumentMemory({
      query: "茉莉花茶的产地和 teapot", sessionDocuments: [{ id: "tea", content }],
    });
    expect(result?.content).toMatch(/^开篇说明。.*….*福州.*….*银壶/s);
    expect(result?.content.length).toBeLessThanOrEqual(1_000);
  });

  it.each(["", "summarize", "unmatched"])("查询 %j 无有效命中时均分开头预算，避免破坏代理对", query => {
    const docs = Array.from({ length: 5 }, (_, index) => ({
      id: String(index), content: String(index) + "🙂".repeat(800),
    }));
    const results = retrieveDocumentMemory({ query, sessionDocuments: docs });
    expect(results).toHaveLength(5);
    for (const result of results) {
      expect(result.content).toBe(result.id + "🙂".repeat(399));
    }
  });

  it("多份长文在共享预算中按相关性选择，最后一个来源的命中也能保留", () => {
    const documents = Array.from({ length: 5 }, (_, index) => ({
      id: String(index), content: filler + (index === 4 ? " kiwi 绿心品种" : " apple"),
    }));
    const results = retrieveDocumentMemory({ query: "Kiwi", sessionDocuments: documents });
    expect(results.find(doc => doc.id === "4")?.content).toContain("绿心品种");
    expect(results.every(doc => doc.content.length <= 1_000)).toBe(true);
    expect(results.reduce((total, doc) => total + doc.content.length, 0)).toBeLessThanOrEqual(4_000);
  });

  it("允许补充跨语言关键词，同次检索仍保留原问题，下一次不沿用关键词", () => {
    const document = { id: "a", content: filler + "matcha 茶道。" + filler + " 抹茶 香气。" };
    const request = { query: "抹茶", systemDocuments: [document] };
    const [both] = retrieveDocumentMemory({ ...request, keywords: ["matcha"] });
    expect(both?.content).toMatch(/茶道.*香气/s);
    expect(retrieveDocumentMemory(request)[0]?.content).not.toContain("茶道");
  });

  it("长文参与排序时，预算内的短文仍可完整返回", () => {
    const first = { id: "short", content: "题目" + "原文。".repeat(332) + "结尾" };
    const results = retrieveDocumentMemory({
      query: "题目", sessionDocuments: [first, { id: "long", content: filler }],
    });
    expect(results[0]).toEqual(first);
  });
});
