import { describe, expect, jest, test } from "@jest/globals";
import { sendError, sendPage, sendSuccess } from "../../src/utils/response.js";

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe("responses", () => {
  test("sendSuccess passes data through, even when it has a data field", () => {
    const res = mockRes();
    sendSuccess(res, "Saved", { title: "x", data: 1 }, 201);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      success: true,
      message: "Saved",
      data: { title: "x", data: 1 },
      timestamp: expect.any(String),
    });
  });

  test("sendPage puts pagination next to the data", () => {
    const res = mockRes();
    sendPage(res, "List", { data: [1], pagination: { page: 1 } });
    expect(res.json.mock.calls[0][0]).toMatchObject({ data: [1], pagination: { page: 1 } });
  });

  test("sendError lists field errors", () => {
    const res = mockRes();
    sendError(res, "Bad", 400, ["Name is too short"]);
    expect(res.json.mock.calls[0][0]).toMatchObject({
      success: false,
      data: null,
      errors: ["Name is too short"],
    });
  });
});
