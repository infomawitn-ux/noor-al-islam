package app.alrafeeq;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "AdhanQueue")
public class AdhanQueuePlugin extends Plugin {

    @PluginMethod
    public void set(PluginCall call) {
        try {
            AdhanRenew.save(getContext(), call.getData().toString());
            AdhanRenew.armNext(getContext());
            call.resolve();
        } catch (Exception e) {
            call.reject("could not save the adhan list", e);
        }
    }
}
