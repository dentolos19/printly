namespace PrintlyServer.Controllers.Dtos;

public record PromptCheckResponse(
    bool HasViolation,
    string[]? DetectedTerms,
    string RewrittenPrompt,
    string? Explanation
);
