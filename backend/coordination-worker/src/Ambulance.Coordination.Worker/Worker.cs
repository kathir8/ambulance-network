namespace Ambulance.Coordination.Worker;
public sealed class Worker(ILogger<Worker> logger) : BackgroundService
{
  protected override async Task ExecuteAsync(CancellationToken stoppingToken)
  {
    logger.LogInformation("Worker scaffold started; outbox processing NOT implemented.");
    try { await Task.Delay(Timeout.InfiniteTimeSpan, stoppingToken); }
    catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
  }
}
