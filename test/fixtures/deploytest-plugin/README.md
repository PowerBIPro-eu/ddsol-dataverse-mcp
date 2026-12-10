# Deploy test plug-in (fixture source)

Source of `../DDSol.DeployTest.Plugins.dll`, the small signed net462 assembly the unit tests of `deploy_plugins` and the assembly reader use. It defines two registrable plug-in classes (`AccountUpdatePlugin`, `EchoApi`) and one abstract class (`NotRegistrable`).

The dll was signed with a throwaway key that is not kept. To rebuild it, create any key (`sn -k key.snk`, or `[System.Security.Cryptography.RSACryptoServiceProvider]::new(1024).ExportCspBlob($true)` written to `key.snk`), run `dotnet build -c Release`, and copy `bin/Release/net462/DDSol.DeployTest.Plugins.dll` over the fixture. The tests do not depend on the key.
