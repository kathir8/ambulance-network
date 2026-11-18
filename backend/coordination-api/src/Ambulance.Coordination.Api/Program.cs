var builder = WebApplication.CreateBuilder(args);
builder.Services.AddProblemDetails();
var app = builder.Build();
app.UseExceptionHandler();
app.MapGet("/health/live", () => Results.Ok(new { status = "alive", service = "Coordination" }));
// No booking/auth/GPS/verification endpoints are implemented by this scaffold.
app.Run();
public partial class Program { }
