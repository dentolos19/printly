using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using PrintlyServer.Data.Entities;

namespace PrintlyServer.Tests;

public class CommunityTests(ServerFixture server)
{
    private static CancellationToken Cancel => TestContext.Current.CancellationToken;

    private Task<Asset> Photo(Account owner) =>
        server.Save(
            new Asset
            {
                Name = "photo.png",
                Type = "image/png",
                Hash = "",
                Size = 1,
                UserId = owner.Id,
            }
        );

    private async Task<Post> Post(Account author, PostStatus status = PostStatus.Published, string caption = "A post") =>
        await server.Save(
            new Post
            {
                AuthorId = author.Id,
                Caption = caption,
                PhotoId = (await Photo(author)).Id,
                PostStatus = status,
            }
        );

    private static async Task<List<Guid>> Ids(HttpClient client, string path)
    {
        var body = await client.GetFromJsonAsync<JsonElement>(path, Cancel);
        var posts = body.ValueKind == JsonValueKind.Array ? body : body.GetProperty("posts");
        return [.. posts.EnumerateArray().Select(p => p.GetProperty("id").GetGuid())];
    }

    [Fact]
    public async Task DraftsAreOnlyForTheirAuthor()
    {
        var author = await server.SignUp();
        var other = await server.SignUp();
        var draft = await Post(author, PostStatus.Draft);

        Assert.DoesNotContain(draft.Id, await Ids(server.Anonymous(), "community/posts?status=Draft&pageSize=100"));
        Assert.DoesNotContain(draft.Id, await Ids(other.Client, $"community/posts?status=Draft&authorId={author.Id}"));
        Assert.Contains(draft.Id, await Ids(author.Client, "community/posts?status=Draft"));
        foreach (var path in new[] { "", "/comments", "/reactions", "/shares" })
        {
            var response = await other.Client.GetAsync($"community/posts/{draft.Id}{path}", Cancel);
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }
        var comment = await other.Client.PostAsJsonAsync("community/comments", new { postId = draft.Id, content = "Hi" }, Cancel);
        Assert.Equal(HttpStatusCode.NotFound, comment.StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await author.Client.GetAsync($"community/posts/{draft.Id}", Cancel)).StatusCode);
    }

    [Fact]
    public async Task PrivateProfilesAreForFollowers()
    {
        var author = await server.SignUp();
        var follower = await server.SignUp();
        var other = await server.SignUp();
        var post = await Post(author);
        await server.Database(d =>
            d.Users.Where(u => u.Id == author.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsPrivate, true), Cancel)
        );
        await server.Save(new UserFollower { FollowerId = follower.Id, FollowingId = author.Id });

        Assert.Equal(HttpStatusCode.NotFound, (await other.Client.GetAsync($"community/posts/{post.Id}", Cancel)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await follower.Client.GetAsync($"community/posts/{post.Id}", Cancel)).StatusCode);
        var followers = await other.Client.GetFromJsonAsync<JsonElement>($"community/follow/{author.Id}/followers", Cancel);
        Assert.Equal(0, followers.GetProperty("users").GetArrayLength());
    }

    [Fact]
    public async Task BlockedPeopleCannotReachEachOther()
    {
        var author = await server.SignUp();
        var blocked = await server.SignUp();
        var post = await Post(author);
        await author.Client.PostAsync($"community/block/{blocked.Id}", null, Cancel);

        var comment = await blocked.Client.PostAsJsonAsync("community/comments", new { postId = post.Id, content = "Hi" }, Cancel);
        var follow = await blocked.Client.PostAsync($"community/follow/{author.Id}", null, Cancel);

        Assert.Equal(HttpStatusCode.NotFound, comment.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, follow.StatusCode);
        Assert.Empty(await Ids(blocked.Client, $"community/users/{author.Id}/posts"));
    }

    [Fact]
    public async Task EmailAddressesStayPrivate()
    {
        var author = await server.SignUp(name: "Ada Lovelace");
        var other = await server.SignUp(name: "Grace");
        var post = await Post(author);
        await other.Client.PostAsJsonAsync("community/comments", new { postId = post.Id, content = "Hi" }, Cancel);
        await other.Client.PostAsync($"community/follow/{author.Id}", null, Cancel);

        foreach (
            var path in new[]
            {
                "community/posts?pageSize=100",
                "community/posts/trending?pageSize=100",
                $"community/posts/{post.Id}",
                $"community/posts/{post.Id}/comments",
                $"community/users/{author.Id}/posts",
                $"community/follow/{author.Id}/followers",
                $"community/follow/{other.Id}/following",
            }
        )
        {
            var body = await server.Anonymous().GetStringAsync(path, Cancel);
            Assert.DoesNotContain("@example.com", body);
        }

        var byEmail = await other.Client.GetFromJsonAsync<JsonElement>($"community/users/search?q={author.Email}", Cancel);
        Assert.Equal(0, byEmail.GetProperty("totalCount").GetInt32());
        var byName = await other.Client.GetStringAsync("community/users/search?q=lovelace&pageSize=100", Cancel);
        Assert.Contains(author.Id, byName);
        Assert.DoesNotContain("@example.com", byName);
    }

    [Fact]
    public async Task PostsOnlyUseTheAuthorsPhotos()
    {
        var owner = await server.SignUp();
        var other = await server.SignUp();
        var photo = await Photo(owner);

        var post = await other.Client.PostAsJsonAsync("community/posts", new { caption = "Mine", photoId = photo.Id }, Cancel);
        var caption = await other.Client.PostAsJsonAsync("community/posts/generate-caption", new { photoId = photo.Id }, Cancel);

        Assert.Equal(HttpStatusCode.BadRequest, post.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, caption.StatusCode);
    }

    [Fact]
    public async Task RepeatedTagsAreSavedOnce()
    {
        var author = await server.SignUp();
        var photo = await Photo(author);

        var response = await author.Client.PostAsJsonAsync(
            "community/posts",
            new { caption = "Tagged", photoId = photo.Id, tags = new[] { "#Shirt", "shirt", " " } },
            Cancel
        );

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var post = await response.Content.ReadFromJsonAsync<JsonElement>(Cancel);
        var saved = await author.Client.GetFromJsonAsync<JsonElement>($"community/posts/{post.GetProperty("id")}", Cancel);
        Assert.Equal(["shirt"], saved.GetProperty("tags").EnumerateArray().Select(t => t.GetString()));
    }

    [Fact]
    public async Task TagsAreListedByUse()
    {
        var author = await server.SignUp();
        var tag = $"tag{Guid.NewGuid():N}"[..20];
        for (var i = 0; i < 2; i++)
        {
            var created = await author.Client.PostAsJsonAsync(
                "community/posts",
                new { caption = "Tagged", photoId = (await Photo(author)).Id, tags = new[] { tag } },
                Cancel
            );
            Assert.True(created.IsSuccessStatusCode, await created.Content.ReadAsStringAsync(Cancel));
        }

        var admin = await server.SignUpAdmin();
        foreach (var path in new[] { "community/tags/popular", "community/admin/stats/trending-tags" })
        {
            var tags = await admin.Client.GetFromJsonAsync<JsonElement>($"{path}?limit=100", Cancel);
            Assert.Contains(tags.EnumerateArray(), t => t.GetProperty("name").GetString() == tag && t.GetProperty("postCount").GetInt32() == 2);
        }
    }

    [Fact]
    public async Task ThreadsAreDeletedWithTheirReplies()
    {
        var author = await server.SignUp();
        var post = await Post(author);
        var first = await server.Save(new PostComment { PostId = post.Id, AuthorId = author.Id, Content = "1" });
        var second = await server.Save(
            new PostComment { PostId = post.Id, AuthorId = author.Id, Content = "2", ParentId = first.Id }
        );
        await server.Save(new PostComment { PostId = post.Id, AuthorId = author.Id, Content = "3", ParentId = second.Id });
        await server.Save(new PostComment { PostId = post.Id, AuthorId = author.Id, Content = "Another" });

        var response = await author.Client.DeleteAsync($"community/comments/{first.Id}", Cancel);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var left = await server.Database(d => d.PostComments.SingleAsync(c => c.PostId == post.Id, Cancel));
        Assert.Equal("Another", left.Content);
    }

    [Fact]
    public async Task PostsCanBeSharedWithoutACaption()
    {
        var author = await server.SignUp();
        var other = await server.SignUp();
        var post = await Post(author);

        var response = await other.Client.PostAsync($"community/posts/{post.Id}/share", null, Cancel);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task FeedsCountAndPage()
    {
        var author = await server.SignUp();
        var reader = await server.SignUp();
        var quiet = await Post(author);
        var popular = await Post(author);
        await reader.Client.PostAsync($"community/follow/{author.Id}", null, Cancel);
        await reader.Client.PostAsJsonAsync("community/reactions", new { postId = popular.Id, reactionType = 1 }, Cancel);
        await reader.Client.PostAsJsonAsync("community/comments", new { postId = popular.Id, content = "Hi" }, Cancel);
        await reader.Client.PostAsync($"community/bookmarks/{popular.Id}/toggle", null, Cancel);

        var feed = await reader.Client.GetFromJsonAsync<JsonElement>("community/posts/feed?page=0&pageSize=0", Cancel);
        Assert.Equal(2, feed.GetProperty("totalPages").GetInt32());
        var top = feed.GetProperty("posts")[0];
        Assert.Equal(popular.Id, top.GetProperty("id").GetGuid());
        Assert.Equal(1, top.GetProperty("commentCount").GetInt32());
        Assert.Equal(1, top.GetProperty("reactionCount").GetInt32());
        Assert.True(top.GetProperty("isBookmarked").GetBoolean());
        Assert.NotEqual(JsonValueKind.Null, top.GetProperty("userReaction").ValueKind);

        var trending = await Ids(server.Anonymous(), "community/posts/trending?pageSize=100");
        Assert.True(trending.IndexOf(popular.Id) < trending.IndexOf(quiet.Id));
        Assert.Equal([popular.Id], (await reader.Client.GetFromJsonAsync<JsonElement>("community/bookmarks", Cancel)).EnumerateArray().Select(b => b.GetProperty("post").GetProperty("id").GetGuid()));
        Assert.DoesNotContain(popular.Id, await Ids(reader.Client, "community/posts/explore?pageSize=100"));
        Assert.Contains(popular.Id, await Ids((await server.SignUpAdmin()).Client, $"community/admin/posts?authorId={author.Id}"));
    }

    [Fact]
    public async Task OnlyStaffDeletePostsOfOthers()
    {
        var author = await server.SignUp();
        var post = await Post(author);

        var other = await (await server.SignUp()).Client.DeleteAsync($"community/posts/{post.Id}", Cancel);
        var staff = await (await server.SignUpAdmin()).Client.DeleteAsync($"community/posts/{post.Id}", Cancel);

        Assert.Equal(HttpStatusCode.Forbidden, other.StatusCode);
        Assert.True(staff.IsSuccessStatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await author.Client.GetAsync($"community/posts/{post.Id}", Cancel)).StatusCode);
    }

    [Fact]
    public async Task StaffFindUsersByNameAndSeeWhoIsBanned()
    {
        var admin = await server.SignUpAdmin();
        var name = $"Zelda {Guid.NewGuid():N}"[..20];
        var user = await server.SignUp(name: name);
        await server.Database(d => d.Users.Where(u => u.Id == user.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsBanned, true), Cancel));

        var users = await admin.Client.GetFromJsonAsync<JsonElement>($"community/admin/users?search={Uri.EscapeDataString(name.ToUpperInvariant())}", Cancel);
        var stats = await admin.Client.GetFromJsonAsync<JsonElement>("community/admin/stats/overview", Cancel);

        Assert.Equal(user.Id, Assert.Single(users.GetProperty("users").EnumerateArray()).GetProperty("id").GetString());
        Assert.True(stats.GetProperty("bannedUsers").GetInt32() > 0);
    }

    [Fact]
    public async Task ReportsNeedAKnownTypeAndAVisibleTarget()
    {
        var author = await server.SignUp();
        var reporter = await server.SignUp();
        var draft = await Post(author, PostStatus.Draft);
        var comment = await server.Save(new PostComment { PostId = draft.Id, AuthorId = author.Id, Content = "Hidden" });

        var type = await reporter.Client.PostAsJsonAsync("community/reports", new { reportType = 9, reason = 0 }, Cancel);
        var reason = await reporter.Client.PostAsJsonAsync("community/reports", new { reportType = 2, reportedUserId = author.Id, reason = 99 }, Cancel);
        var hidden = await reporter.Client.PostAsJsonAsync("community/reports", new { reportType = 1, commentId = comment.Id, reason = 0 }, Cancel);

        Assert.Equal(HttpStatusCode.BadRequest, type.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, reason.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, hidden.StatusCode);
    }

    [Fact]
    public async Task ProfilesNameMembersWithoutPosts()
    {
        var member = await server.SignUp(name: "Quinn Lee");
        var other = await server.SignUp();

        var stats = await other.Client.GetFromJsonAsync<JsonElement>($"community/users/{member.Id}/stats", Cancel);

        Assert.Equal("Quinn Lee", stats.GetProperty("name").GetString());
        Assert.DoesNotContain("@", stats.GetRawText());
    }

    [Fact]
    public async Task ReportsOnlyNameContentThatBelongsTogether()
    {
        var author = await server.SignUp();
        var other = await server.SignUp();
        var reporter = await server.SignUp();
        var post = await Post(author);
        var otherPost = await Post(other);
        var comment = await server.Save(new PostComment { PostId = post.Id, AuthorId = other.Id, Content = "Reported" });
        Task<HttpResponseMessage> Report(object body) => reporter.Client.PostAsJsonAsync("community/reports", body, Cancel);

        foreach (
            var mismatch in new object[]
            {
                new { reportType = 0, postId = post.Id, reportedUserId = other.Id, reason = 0 },
                new { reportType = 0, postId = otherPost.Id, commentId = comment.Id, reason = 0 },
                new { reportType = 1, commentId = comment.Id, postId = otherPost.Id, reason = 0 },
                new { reportType = 1, commentId = comment.Id, reportedUserId = author.Id, reason = 0 },
                new { reportType = 2, reportedUserId = author.Id, postId = otherPost.Id, reason = 0 },
                new { reportType = 2, reportedUserId = author.Id, commentId = comment.Id, reason = 0 },
            }
        )
            Assert.Equal(HttpStatusCode.BadRequest, (await Report(mismatch)).StatusCode);

        var matching = await Report(new { reportType = 1, commentId = comment.Id, postId = post.Id, reportedUserId = other.Id, reason = 0 });
        var repeated = await Report(new { reportType = 1, commentId = comment.Id, reason = 0 });

        Assert.Equal(HttpStatusCode.Created, matching.StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, repeated.StatusCode);
        var saved = Assert.Single(await server.Database(d => d.Reports.Where(r => r.ReporterId == reporter.Id).ToListAsync(Cancel)));
        Assert.Equal((null, comment.Id, null), (saved.PostId, saved.CommentId, saved.ReportedUserId));
    }

    [Fact]
    public async Task StaffSeeWhatWasReportedAndWhetherItIsGone()
    {
        var staff = await server.SignUpAdmin();
        var author = await server.SignUp(name: "Ada Lovelace");
        var commenter = await server.SignUp(name: "Grace Hopper");
        var reporter = await server.SignUp();
        var post = await Post(author, caption: "A reported post");
        var hiddenPost = await Post(author, caption: "A deleted post");
        PostComment Comment(Post on, string text) => new() { PostId = on.Id, AuthorId = commenter.Id, Content = text };
        var kept = await server.Save(Comment(post, "<b>Rude</b>"));
        var gone = await server.Save(Comment(post, "Gone"));
        var orphan = await server.Save(Comment(hiddenPost, "Left behind"));

        async Task<Guid> Report(object body)
        {
            var response = await reporter.Client.PostAsJsonAsync("community/reports", body, Cancel);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            return (await response.Content.ReadFromJsonAsync<JsonElement>(Cancel)).GetProperty("id").GetGuid();
        }
        var onKept = await Report(new { reportType = 1, commentId = kept.Id, reason = 0 });
        var onGone = await Report(new { reportType = 1, commentId = gone.Id, reason = 0 });
        var onOrphan = await Report(new { reportType = 1, commentId = orphan.Id, reason = 0 });
        var onPost = await Report(new { reportType = 0, postId = post.Id, reason = 0 });
        var onHiddenPost = await Report(new { reportType = 0, postId = hiddenPost.Id, reason = 0 });
        var onMember = await Report(new { reportType = 2, reportedUserId = author.Id, reason = 0 });
        Assert.True((await staff.Client.DeleteAsync($"community/admin/comments/{gone.Id}", Cancel)).IsSuccessStatusCode);
        Assert.True((await staff.Client.DeleteAsync($"community/posts/{hiddenPost.Id}", Cancel)).IsSuccessStatusCode);

        var body = await staff.Client.GetFromJsonAsync<JsonElement>("community/admin/reports?pageSize=50", Cancel);
        var reports = body.GetProperty("reports").EnumerateArray().ToDictionary(r => r.GetProperty("id").GetGuid());
        void Check(Guid id, string? content, string? name, Guid? postId, bool isDeleted)
        {
            var report = reports[id];
            Assert.Equal(content, report.GetProperty("reportedContent").GetString());
            Assert.Equal(name, report.GetProperty("reportedUserName").GetString());
            Assert.Equal(postId?.ToString(), report.GetProperty("postId").GetString());
            Assert.Equal(isDeleted, report.GetProperty("isDeleted").GetBoolean());
        }
        Check(onKept, "<b>Rude</b>", "Grace Hopper", post.Id, false);
        Check(onGone, null, null, null, true);
        Check(onOrphan, "Left behind", "Grace Hopper", null, false);
        Check(onPost, "A reported post", "Ada Lovelace", post.Id, false);
        Check(onHiddenPost, "A deleted post", "Ada Lovelace", null, true);
        Check(onMember, null, "Ada Lovelace", null, false);
        Assert.Equal(commenter.Email, reports[onKept].GetProperty("reportedUserEmail").GetString());

        Assert.Equal(HttpStatusCode.Forbidden, (await reporter.Client.GetAsync("community/admin/reports", Cancel)).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await server.Anonymous().GetAsync("community/admin/reports", Cancel)).StatusCode);
    }

    [Fact]
    public async Task BlockingWithdrawsFollowRequests()
    {
        var author = await server.SignUp();
        var other = await server.SignUp();
        await server.Database(d => d.Users.Where(u => u.Id == author.Id).ExecuteUpdateAsync(s => s.SetProperty(u => u.IsPrivate, true), Cancel));
        await other.Client.PostAsync($"community/follow/{author.Id}", null, Cancel);
        Assert.True(await server.Database(d => d.FollowRequests.AnyAsync(r => r.TargetId == author.Id, Cancel)));

        await author.Client.PostAsync($"community/block/{other.Id}", null, Cancel);

        Assert.False(await server.Database(d => d.FollowRequests.AnyAsync(r => r.TargetId == author.Id, Cancel)));
    }
}
