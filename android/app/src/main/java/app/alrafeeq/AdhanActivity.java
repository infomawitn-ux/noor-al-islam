package app.alrafeeq;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.text.SpannableStringBuilder;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextClock;
import android.widget.TextView;

// The adhan page over the lock screen: the words appear one by one as they are called. It closes
// when the adhan ends, and the phone then switches its screen off as usual.
public class AdhanActivity extends Activity {

    private static final String TAKBIR = "اللهُ أَكْبَرُ اللهُ أَكْبَرُ";
    private static final String TAWHID = "أَشْهَدُ أَلَّا إِلَهَ إِلَّا اللهُ";
    private static final String RISALA = "أَشْهَدُ أَنَّ مُحَمَّدًا رَسُولُ اللهِ";
    private static final String SALAH = "حَيَّ عَلَى الصَّلَاةِ";
    private static final String FALAH = "حَيَّ عَلَى الْفَلَاحِ";
    private static final String KHAYR = "الصَّلَاةُ خَيْرٌ مِنَ النَّوْمِ";
    private static final String TAHLIL = "لَا إِلَهَ إِلَّا اللهُ";
    private static final String[] PHRASES = {
        TAKBIR, TAWHID, TAWHID, RISALA, RISALA, SALAH, SALAH, FALAH, FALAH, TAKBIR, TAHLIL,
    };
    private static final String[] FAJR_PHRASES = {
        TAKBIR, TAWHID, TAWHID, RISALA, RISALA, SALAH, SALAH, FALAH, FALAH, KHAYR, KHAYR, TAKBIR, TAHLIL,
    };
    // Where each phrase starts and ends in res/raw/adhan.ogg and adhan_fajr.ogg, from the silences (ms).
    private static final int[][] TIMES = {
        {80, 5500}, {8020, 15280}, {17700, 27890}, {30200, 37560}, {40230, 50590}, {54700, 65710},
        {69410, 82410}, {85540, 99930}, {102660, 119340}, {121980, 128660}, {130000, 136780},
    };
    private static final int[][] FAJR_TIMES = {
        {400, 6270}, {7710, 13840}, {15010, 23650}, {25190, 30940}, {32180, 40320}, {42020, 51670},
        {53630, 64090}, {65440, 73270}, {75320, 83980}, {85950, 92690}, {94530, 102830}, {104640, 111060},
        {112130, 118860},
    };

    private final Handler handler = new Handler(Looper.getMainLooper());
    private TextView words;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER);
        page.setBackgroundColor(Color.parseColor("#0b2a55"));
        page.setPadding(dp(24), dp(24), dp(24), dp(24));
        page.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);

        page.addView(text(getIntent().getStringExtra("title"), 28, "#6cc1ff"));
        TextClock clock = new TextClock(this);
        clock.setFormat12Hour("h:mm");
        clock.setFormat24Hour("HH:mm");
        clock.setTextSize(56);
        clock.setTextColor(Color.WHITE);
        clock.setGravity(Gravity.CENTER);
        page.addView(clock);

        words = text("", 40, "#ffffff");
        words.setLineSpacing(0, 1.3f);
        words.setMinHeight(dp(220));
        words.setGravity(Gravity.CENTER);
        page.addView(words);

        Button stop = new Button(this);
        stop.setText(getIntent().getStringExtra("stop"));
        stop.setTextSize(20);
        stop.setTextColor(Color.parseColor("#04203f"));
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(Color.parseColor("#6cc1ff"));
        shape.setCornerRadius(dp(14));
        stop.setBackground(shape);
        stop.setPadding(dp(32), dp(14), dp(32), dp(14));
        stop.setOnClickListener(v -> {
            startService(new Intent(this, AdhanService.class).setAction(AdhanService.STOP));
            finish();
        });
        page.addView(stop, new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT));
        setContentView(page);
    }

    @Override
    public boolean onKeyDown(int code, KeyEvent event) {
        if (code == KeyEvent.KEYCODE_VOLUME_DOWN || code == KeyEvent.KEYCODE_VOLUME_UP || code == KeyEvent.KEYCODE_VOLUME_MUTE) {
            AdhanService.adjust(code == KeyEvent.KEYCODE_VOLUME_UP ? 1 : -1);
            return true;
        }
        return super.onKeyDown(code, event);
    }

    @Override
    protected void onResume() {
        super.onResume();
        follow();
    }

    @Override
    protected void onPause() {
        handler.removeCallbacksAndMessages(null);
        super.onPause();
    }

    private void follow() {
        if (!AdhanService.isActive()) {
            finish();
            return;
        }
        show(AdhanService.position());
        handler.postDelayed(this::follow, 100);
    }

    private void show(int at) {
        int[][] times = AdhanService.isFajr() ? FAJR_TIMES : TIMES;
        int phrase = -1;
        for (int i = 0; i < times.length; i++) if (at >= times[i][0]) phrase = i;
        if (phrase < 0) {
            words.setText("");
            return;
        }
        String[] parts = (AdhanService.isFajr() ? FAJR_PHRASES : PHRASES)[phrase].split(" ");
        // a longer word takes longer to call, and the last one of a phrase is drawn out
        float[] weight = new float[parts.length];
        float total = 0;
        for (int i = 0; i < parts.length; i++) {
            for (char c : parts[i].toCharArray()) if (Character.isLetter(c)) weight[i]++;
            if (i == parts.length - 1) weight[i] *= 1.6f;
            total += weight[i];
        }
        float done = (float) (at - times[phrase][0]) / (times[phrase][1] - times[phrase][0]) * total;
        SpannableStringBuilder text = new SpannableStringBuilder();
        float start = 0;
        for (int i = 0; i < parts.length && start <= done; i++) {
            if (i > 0) text.append(' ');
            int from = text.length();
            text.append(parts[i]);
            if (done < start + weight[i]) {
                text.setSpan(new ForegroundColorSpan(Color.parseColor("#ffd27a")), from, text.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            }
            start += weight[i];
        }
        words.setText(text);
    }

    private TextView text(String value, int size, String color) {
        TextView t = new TextView(this);
        t.setText(value);
        t.setTextSize(size);
        t.setTextColor(Color.parseColor(color));
        t.setGravity(Gravity.CENTER);
        t.setPadding(0, dp(12), 0, dp(12));
        return t;
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }
}
