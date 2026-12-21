using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using PrintlyServer.Extensions;

namespace PrintlyServer.Data;

public class DatabaseContextFactory : IDesignTimeDbContextFactory<DatabaseContext>
{
    public DatabaseContext CreateDbContext(string[] args)
    {
        // Design-time commands fall back to the local Compose database.
        if (Environment.GetEnvironmentVariable("DATABASE_URL") is null)
            Environment.SetEnvironmentVariable("DATABASE_URL", "postgresql://printly:printly@localhost:5432/main");

        var options = new DbContextOptionsBuilder<DatabaseContext>();
        if (!options.IsConfigured)
            options.UseDatabase();
        return new DatabaseContext(options.Options);
    }
}
