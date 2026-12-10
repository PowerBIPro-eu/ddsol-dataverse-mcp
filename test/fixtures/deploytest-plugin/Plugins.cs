using System;
using Microsoft.Xrm.Sdk;
namespace DDSol.DeployTest.Plugins
{
    /// <summary>Throwaway plug-in used to test deploy_plugins; it only traces.</summary>
    public class AccountUpdatePlugin : IPlugin
    {
        public void Execute(IServiceProvider serviceProvider)
        {
            var tracing = (ITracingService)serviceProvider.GetService(typeof(ITracingService));
            tracing.Trace("DeployTest AccountUpdatePlugin ran.");
        }
    }
    /// <summary>Throwaway Custom API implementation; echoes its input.</summary>
    public class EchoApi : IPlugin
    {
        public void Execute(IServiceProvider serviceProvider)
        {
            var context = (IPluginExecutionContext)serviceProvider.GetService(typeof(IPluginExecutionContext));
            context.OutputParameters["ddsol_Echoed"] = context.InputParameters.Contains("ddsol_Text") ? context.InputParameters["ddsol_Text"] : null;
        }
    }
    public abstract class NotRegistrable { }
}
