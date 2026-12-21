
import { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import Layout from '@/components/layout/Layout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { MentionInput, renderContentWithMentionsAndLinks } from '@/components/MentionInput';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useBackClose } from '@/lib/backStack';
import { ReportBlockMenu } from '@/components/ReportBlockMenu';
import { Heart, MessageCircle, Repeat2, Send, Loader2, X, Image as ImageIcon, UserPlus, UserMinus } from 'lucide-react';

// Типы поста и ответа
interface PostReply {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  author_name: string;
  author_username: string | null;
}

interface PostWithProfile {
  id: string;
  content: string;
  created_at: string;
  user_id: string;
  author_name: string;
  author_username: string | null;
  like_count: number;
  user_has_liked: boolean;
  reply_count: number;
  echo_count: number;
  user_has_echoed: boolean;
  sticker: string | null;
  image_url: string | null;
  echo_message?: string | null;
}

interface Profile {
  user_id: string;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  pride_coins: number;
  follower_count: number;
  following_count: number;
  is_followed_by_me: boolean;
}

// Компонент для радужного отображения никнейма
const RainbowUsername = ({ username }: { username: string }) => {
  const rainbowColors = [
    'text-red-500',
    'text-orange-500',
    'text-yellow-500',
    'text-green-500',
    'text-blue-500',
    'text-purple-500',
  ];
  return (
    <span className="text-sm font-medium">
      {username.split('').map((char, index) => (
        <span key={index} className={rainbowColors[index % rainbowColors.length]}>
          {char}
        </span>
      ))}
    </span>
  );
};

const MAX_POST_LENGTH = 5000;

const UserProfilePage = () => {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading } = useAuth();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [posts, setPosts] = useState<PostWithProfile[]>([]);
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isLoadingPosts, setIsLoadingPosts] = useState(true);
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);

  // Состояния для взаимодействий (лайки, эхо, ответы)
  const [likingPostId, setLikingPostId] = useState<string | null>(null);
  const [echoingPostId, setEchoingPostId] = useState<string | null>(null);
  const [replyingToPost, setReplyingToPost] = useState<PostWithProfile | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);
  const [replies, setReplies] = useState<PostReply[]>([]);
  const [isLoadingReplies, setIsLoadingReplies] = useState(false);

  // Состояния для цитирования (quote echo)
  const [quotingPost, setQuotingPost] = useState<PostWithProfile | null>(null);
  const [quoteContent, setQuoteContent] = useState('');
  const [isSubmittingQuote, setIsSubmittingQuote] = useState(false);

  // Перенаправление неавторизованного пользователя на логин
  useEffect(() => {
    if (!loading && !user) navigate('/login');
  }, [loading, user, navigate]);

  // Определяем, чей профиль открыт
  const isOwnProfile = profile && user && profile.user_id === user.id;

  // Загрузка профиля и постов
  const fetchProfileAndPosts = useCallback(async () => {
    if (!username || !user) return;

    setIsLoadingProfile(true);
    setIsLoadingPosts(true);

    // Получаем профиль по никнейму
    // Имена хранятся и с «@», и без него
    const otherForm = username.startsWith('@') ? username.slice(1) : `@${username}`;
    const { data: matches, error: profileError } = await supabase
      .from('profiles')
      .select('user_id, display_name, username, bio, avatar_url, banner_url, pride_coins')
      .in('username', [username, otherForm]);
    const profileData = matches?.find((p) => p.username === username) ?? matches?.[0];

    if (profileError || !profileData) {
      setProfile(null);
      setIsLoadingProfile(false);
      setPosts([]);
      setIsLoadingPosts(false);
      return;
    }

    const { count: followerCount } = await supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('following_id', profileData.user_id);

    const { count: followingCount } = await supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('follower_id', profileData.user_id);

    let isFollowedByMe = false;
    if (user && user.id !== profileData.user_id) {
      const { data: followData } = await supabase
        .from('follows')
        .select('id')
        .eq('follower_id', user.id)
        .eq('following_id', profileData.user_id)
        .maybeSingle();
      isFollowedByMe = !!followData;
    }

    setProfile({
      ...(profileData as any),
      follower_count: followerCount || 0,
      following_count: followingCount || 0,
      is_followed_by_me: isFollowedByMe
    });
    setIsLoadingProfile(false);

    // Посты пользователя с реальными счётчиками (одним запросом к серверу)
    const { data: feedData, error: postsError } = await supabase.rpc('get_feed', {
      _mode: 'author',
      _author: profileData.user_id,
      _limit: 50,
    });

    if (postsError || !feedData) {
      setPosts([]);
      setIsLoadingPosts(false);
      return;
    }

    const postsWithProfiles: PostWithProfile[] = feedData.map((row) => ({
      id: row.post_id,
      content: row.content,
      created_at: row.created_at,
      user_id: row.author_id,
      author_name: row.author_name || 'Anonymous',
      author_username: row.author_username,
      like_count: Number(row.like_count),
      user_has_liked: row.liked_by_me,
      reply_count: Number(row.reply_count),
      echo_count: Number(row.echo_count),
      user_has_echoed: row.echoed_by_me,
      sticker: row.sticker,
      image_url: row.image_url,
    }));

    setPosts(postsWithProfiles);
    setIsLoadingPosts(false);
  }, [username, user]);

  useEffect(() => {
    if (!user) return;
    fetchProfileAndPosts();
  }, [user, fetchProfileAndPosts]);

  const updatePost = (postId: string, change: (post: PostWithProfile) => Partial<PostWithProfile>) => {
    setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, ...change(p) } : p)));
  };

  // Лайк/анлайк
  const handleLike = async (postId: string, hasLiked: boolean) => {
    if (!user || likingPostId) return;
    setLikingPostId(postId);
    try {
      const { error } = hasLiked
        ? await supabase.from('post_likes').delete().eq('post_id', postId).eq('user_id', user.id)
        : await supabase.from('post_likes').insert({ post_id: postId, user_id: user.id });
      if (error) throw error;
      updatePost(postId, (p) => ({
        user_has_liked: !hasLiked,
        like_count: Math.max(0, p.like_count + (hasLiked ? -1 : 1)),
      }));
    } catch {
      toast({ title: 'Error', description: 'Failed to update like.', variant: 'destructive' });
    } finally {
      setLikingPostId(null);
    }
  };

  // Удаление эхо (без комментария)
  const handleRemoveEcho = async (postId: string) => {
    if (!user || echoingPostId) return;
    setEchoingPostId(postId);
    try {
      const { error } = await supabase.from('post_echoes').delete().eq('post_id', postId).eq('user_id', user.id);
      if (error) throw error;
      updatePost(postId, (p) => ({ user_has_echoed: false, echo_count: Math.max(0, p.echo_count - 1) }));
      toast({ title: 'Echo removed', description: 'Your echo has been removed.' });
    } catch {
      toast({ title: 'Error', description: 'Failed to remove echo.', variant: 'destructive' });
    } finally {
      setEchoingPostId(null);
    }
  };

  // Открыть модальное окно цитирования
  const openQuoteModal = (post: PostWithProfile) => {
    setQuotingPost(post);
    setQuoteContent('');
  };

  // Закрыть модальное окно цитирования
  const closeQuoteModal = () => {
    setQuotingPost(null);
    setQuoteContent('');
  };

  const handleFollowToggle = async () => {
    if (!user || !profile || isOwnProfile || isTogglingFollow) return;
    setIsTogglingFollow(true);
    
    try {
      if (profile.is_followed_by_me) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', profile.user_id);
          
        if (error) throw error;
          
        setProfile(prev => prev ? {
          ...prev,
          follower_count: Math.max(0, prev.follower_count - 1),
          is_followed_by_me: false
        } : null);
        toast({ title: 'Unfollowed', description: `You unfollowed ${profile.display_name}` });
      } else {
        const { error } = await supabase
          .from('follows')
          .insert({
            follower_id: user.id,
            following_id: profile.user_id
          });
          
        if (error) throw error;
          
        setProfile(prev => prev ? {
          ...prev,
          follower_count: prev.follower_count + 1,
          is_followed_by_me: true
        } : null);
        toast({ title: 'Followed!', description: `You are now following ${profile.display_name}` });
      }
    } catch (error: any) {
      console.error("Follow error:", error);
      toast({ title: 'Error', description: error.message || 'Failed to update follow status', variant: 'destructive' });
    } finally {
      setIsTogglingFollow(false);
    }
  };

  // Отправка цитирующего эхо
  const handleSubmitQuote = async () => {
    if (!user || !quotingPost || isSubmittingQuote) return;
    setIsSubmittingQuote(true);
    try {
      const { error } = await supabase.from('post_echoes').insert({
        post_id: quotingPost.id,
        user_id: user.id,
        message: quoteContent.trim() || null,
      });
      if (error) throw error;
      toast({
        title: 'Echoed!',
        description: quoteContent.trim() ? 'You added a comment.' : 'You amplified this voice.',
      });
      updatePost(quotingPost.id, (p) => ({ user_has_echoed: true, echo_count: p.echo_count + 1 }));
      closeQuoteModal();
    } catch {
      toast({ title: 'Error', description: 'Failed to add echo.', variant: 'destructive' });
    } finally {
      setIsSubmittingQuote(false);
    }
  };

  // Открытие ветки ответов
  const openReplyThread = async (post: PostWithProfile) => {
    setReplyingToPost(post);
    setIsLoadingReplies(true);
    const { data: repliesData, error: repliesError } = await supabase
      .from('post_replies')
      .select('id, content, created_at, user_id')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });
    if (repliesError) {
      toast({ title: 'Error', description: 'Could not load replies.', variant: 'destructive' });
    }
    if (repliesData && repliesData.length > 0) {
      const userIds = [...new Set(repliesData.map((r) => r.user_id))];
      const { data: profilesData } = await supabase
        .from('profiles')
        .select('user_id, display_name, username')
        .in('user_id', userIds);
      const profileMap = new Map<string, { display_name: string; username: string | null }>();
      profilesData?.forEach((p) =>
        profileMap.set(p.user_id, { display_name: p.display_name || 'Anonymous', username: p.username })
      );
      const repliesWithProfiles: PostReply[] = repliesData.map((reply) => ({
        ...reply,
        author_name: profileMap.get(reply.user_id)?.display_name || 'Anonymous',
        author_username: profileMap.get(reply.user_id)?.username || null,
      }));
      setReplies(repliesWithProfiles);
    } else {
      setReplies([]);
    }
    setIsLoadingReplies(false);
  };

  // Отправка ответа
  const handleSubmitReply = async () => {
    if (!replyContent.trim() || !user || !replyingToPost) return;
    setIsSubmittingReply(true);
    try {
      const { error } = await supabase
        .from('post_replies')
        .insert({ post_id: replyingToPost.id, user_id: user.id, content: replyContent.trim() });
      if (error) throw error;
      setReplyContent('');
      toast({ title: 'Reply posted!', description: 'Your reply has been added.' });
      await openReplyThread(replyingToPost);
      updatePost(replyingToPost.id, (p) => ({ reply_count: p.reply_count + 1 }));
    } catch {
      toast({ title: 'Error', description: 'Failed to post reply.', variant: 'destructive' });
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const closeReplyThread = () => {
    setReplyingToPost(null);
    setReplies([]);
    setReplyContent('');
  };

  const removeReply = (replyId: string) => {
    setReplies((prev) => prev.filter((r) => r.id !== replyId));
    if (replyingToPost) {
      updatePost(replyingToPost.id, (p) => ({ reply_count: Math.max(0, p.reply_count - 1) }));
    }
  };

  // Кнопка «Назад» в Android сначала закрывает открытое окно
  useBackClose(!!replyingToPost, closeReplyThread);
  useBackClose(!!quotingPost, closeQuoteModal);

  // Состояния для создания нового поста (только на своём профиле)
  const [postContent, setPostContent] = useState('');
  const [isPosting, setIsPosting] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const handleImageUpload = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/jpeg,image/png,image/gif,image/webp';
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      if (file.size > 5 * 1024 * 1024) {
        toast({ title: 'File too large', description: 'Images must be under 5MB.', variant: 'destructive' });
        return;
      }
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result as string);
      reader.readAsDataURL(file);
    };
    input.click();
  };

  const handlePost = async () => {
    if ((!postContent.trim() && !selectedImage) || !user) return;
    if (postContent.length > MAX_POST_LENGTH) {
      toast({
        title: 'Post too long',
        description: `Posts must be ${MAX_POST_LENGTH.toLocaleString()} characters or less.`,
        variant: 'destructive',
      });
      return;
    }
    setIsPosting(true);
    try {
      let uploadedImageUrl: string | null = null;
      if (selectedImage) {
        const fileExt = selectedImage.name.split('.').pop();
        const filePath = `posts/${user.id}/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('pride-social-network')
          .upload(filePath, selectedImage);
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage
          .from('pride-social-network')
          .getPublicUrl(filePath);
        uploadedImageUrl = urlData.publicUrl;
      }

      const trimmedContent = postContent.trim();
      const { error } = await supabase
        .from('posts')
        .insert({ content: trimmedContent, user_id: user.id, image_url: uploadedImageUrl } as any)
        .select('id')
        .single();
      if (error) throw error;

      setPostContent('');
      setSelectedImage(null);
      setImagePreview(null);
      toast({ title: 'Posted!', description: 'Your post has been shared.' });
      fetchProfileAndPosts();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error?.message || 'Failed to create post.',
        variant: 'destructive',
      });
    } finally {
      setIsPosting(false);
    }
  };

  if (loading || isLoadingProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  // Если профиль не найден
  if (!profile) {
    return (
      <Layout hideFooter>
        <div className="container py-6">
          <p className="text-muted-foreground">User not found.</p>
        </div>
      </Layout>
    );
  }

  const displayName = profile.display_name || profile.username || 'User';
  const userInitial = displayName[0].toUpperCase();

  return (
    <Layout hideFooter>
      <div className="min-h-[calc(100vh-4rem)] bg-muted/30">
        <div className="container py-6">
          <div className="max-w-2xl mx-auto space-y-6">
            {/* Заголовок профиля */}
            <Card className="overflow-hidden">
              {/* Banner */}
              <div className="w-full h-32 sm:h-40 relative">
                {profile.banner_url ? (
                  <img src={profile.banner_url} alt="Banner" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full gradient-pride opacity-30" />
                )}
              </div>
              <CardContent className="p-6 flex flex-col items-center text-center -mt-12 relative">
                <Avatar className="h-20 w-20 border-4 border-background shadow-lg">
                  {profile.avatar_url ? (
                    <AvatarImage src={profile.avatar_url} alt={displayName} />
                  ) : null}
                  <AvatarFallback className="gradient-pride text-primary-foreground text-2xl">
                    {userInitial}
                  </AvatarFallback>
                </Avatar>
                <h1 className="text-2xl font-display font-bold mt-3">{displayName}</h1>
                {profile.username && (
                  <p className="mt-1">
                    <RainbowUsername username={profile.username} />
                  </p>
                )}
                
                <div className="flex gap-4 mt-3 text-sm text-muted-foreground">
                  <div><strong className="text-foreground">{profile.following_count}</strong> Following</div>
                  <div><strong className="text-foreground">{profile.follower_count}</strong> Followers</div>
                </div>

                {!isOwnProfile && (
                  <div className="mt-4 flex items-center gap-2">
                  <Button 
                    className="gap-2" 
                    variant={profile.is_followed_by_me ? "outline" : "pride"}
                    onClick={handleFollowToggle}
                    disabled={isTogglingFollow}
                  >
                    {isTogglingFollow ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : profile.is_followed_by_me ? (
                      <>
                        <UserMinus className="h-4 w-4" /> Unfollow
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" /> Follow
                      </>
                    )}
                  </Button>
                  <ReportBlockMenu
                    targetType="user"
                    targetId={profile.user_id}
                    targetUserId={profile.user_id}
                    targetName={profile.display_name || undefined}
                    onBlocked={() => navigate('/dashboard')}
                  />
                  </div>
                )}

                {profile.bio && (
                  <p className="mt-3 text-sm text-muted-foreground whitespace-pre-wrap">{profile.bio}</p>
                )}
              </CardContent>
            </Card>

            {/* Компонент создания поста (только для своего профиля) */}
            {isOwnProfile && (
              <Card>
                <CardContent className="p-4">
                  <div className="flex gap-4">
                    <Avatar className="h-10 w-10">
                      <AvatarFallback className="gradient-pride text-primary-foreground">{userInitial}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <MentionInput
                        value={postContent}
                        onChange={setPostContent}
                        placeholder="What's on your mind? Use @ to mention users"
                        maxLength={MAX_POST_LENGTH}
                      />
                      {imagePreview && (
                        <div className="mt-2 relative inline-block">
                          <img src={imagePreview} alt="Preview" className="max-h-48 rounded-lg border border-border" />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6"
                            onClick={() => { setSelectedImage(null); setImagePreview(null); }}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-4 border-t border-border mt-4">
                        <div className="flex items-center gap-4">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-primary"
                            onClick={handleImageUpload}
                          >
                            <ImageIcon className="h-5 w-5" />
                          </Button>
                          <span
                            className={`text-xs ${
                              postContent.length > MAX_POST_LENGTH * 0.9 ? 'text-destructive' : 'text-muted-foreground'
                            }`}
                          >
                            {postContent.length.toLocaleString()}/{MAX_POST_LENGTH.toLocaleString()}
                          </span>
                        </div>
                        <Button
                          variant="pride"
                          size="sm"
                          onClick={handlePost}
                          disabled={(!postContent.trim() && !selectedImage) || isPosting}
                          className="gap-2"
                        >
                          {isPosting ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Send className="h-4 w-4" />
                          )}
                          Post
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Список постов */}
            <div className="space-y-4">
              {isLoadingPosts ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-muted-foreground" />
                  </CardContent>
                </Card>
              ) : posts.length === 0 ? (
                <Card>
                  <CardContent className="p-12 text-center">
                    <p className="text-muted-foreground">No posts yet.</p>
                  </CardContent>
                </Card>
              ) : (
                posts.map((post) => (
                  <Card key={post.id}>
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        <Avatar className="h-10 w-10">
                          {profile.avatar_url ? (
                            <AvatarImage src={profile.avatar_url} alt={post.author_name} />
                          ) : null}
                          <AvatarFallback className="bg-primary/10 text-primary">
                            {post.author_name[0].toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mb-1">
                            <Link to={`/users/${encodeURIComponent(post.author_username || '')}`} className="font-semibold hover:underline">
                              {post.author_name}
                            </Link>
                            {post.author_username && (
                              <Link to={`/users/${encodeURIComponent(post.author_username)}`} className="hover:underline">
                                <RainbowUsername username={post.author_username} />
                              </Link>
                            )}
                            <span className="text-muted-foreground text-sm">· {formatTimeAgo(post.created_at)}</span>
                            <div className="ml-auto -my-1">
                              <ReportBlockMenu
                                targetType="post"
                                targetId={post.id}
                                targetUserId={post.user_id}
                                targetName={post.author_name}
                                onBlocked={() => navigate('/dashboard')}
                                onDeleted={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
                              />
                            </div>
                          </div>
                          {/* Отображаем цитату, если пост является эхо с комментарием */}
                          {post.echo_message && (
                            <p className="text-foreground mb-2 whitespace-pre-wrap">
                              {renderContentWithMentionsAndLinks(post.echo_message)}
                            </p>
                          )}
                          <p className="text-foreground mb-4 whitespace-pre-wrap">
                            {renderContentWithMentionsAndLinks(post.content)}
                          </p>
                          {post.sticker && (
                            <div className="mb-4">
                              <span className="text-5xl">{post.sticker}</span>
                            </div>
                          )}
                          {post.image_url && (
                            <div className="mb-4">
                              <img
                                src={post.image_url}
                                alt="Post image"
                                className="rounded-lg border border-border max-h-96 w-auto object-contain"
                                loading="lazy"
                              />
                            </div>
                          )}
                          <div className="flex items-center gap-6">
                            <button
                              onClick={() => handleLike(post.id, post.user_has_liked)}
                              disabled={likingPostId === post.id}
                              className={`flex items-center gap-2 transition-colors ${
                                post.user_has_liked ? 'text-pride-pink' : 'text-muted-foreground hover:text-pride-pink'
                              }`}
                            >
                              <Heart className={`h-4 w-4 ${post.user_has_liked ? 'fill-current' : ''}`} />
                              <span className="text-sm">{post.like_count}</span>
                            </button>
                            <button
                              onClick={() => openReplyThread(post)}
                              className="flex items-center gap-2 text-muted-foreground hover:text-pride-blue transition-colors"
                            >
                              <MessageCircle className="h-4 w-4" />
                              <span className="text-sm">{post.reply_count}</span>
                            </button>
                            <button
                              onClick={() => {
                                if (post.user_has_echoed) {
                                  handleRemoveEcho(post.id);
                                } else {
                                  openQuoteModal(post);
                                }
                              }}
                              disabled={echoingPostId === post.id}
                              className={`flex items-center gap-2 transition-colors ${
                                post.user_has_echoed
                                  ? 'text-pride-green'
                                  : 'text-muted-foreground hover:text-pride-green'
                              }`}
                              title="Echo - Amplify this voice"
                            >
                              <Repeat2 className={`h-4 w-4 ${post.user_has_echoed ? 'text-pride-green' : ''}`} />
                              <span className="text-sm">{post.echo_count}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Модальное окно ответов */}
        {replyingToPost && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-6">
            <Card className="w-full max-w-3xl h-[85vh] overflow-hidden flex flex-col">
              <CardHeader className="flex-row items-center justify-between border-b pb-4">
                <CardTitle className="text-lg">Reply to {replyingToPost.author_name}</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={closeReplyThread}
                  aria-label="Close reply modal"
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* Оригинальный пост */}
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-center gap-2 mb-2">
                    <Link to={`/users/${encodeURIComponent(replyingToPost.author_username || '')}`} className="font-semibold text-sm hover:underline">
                      {replyingToPost.author_name}
                    </Link>
                    {replyingToPost.author_username && (
                      <Link to={`/users/${encodeURIComponent(replyingToPost.author_username)}`}>
                        <RainbowUsername username={replyingToPost.author_username} />
                      </Link>
                    )}
                    <span className="text-xs text-muted-foreground">· {formatTimeAgo(replyingToPost.created_at)}</span>
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {renderContentWithMentionsAndLinks(replyingToPost.content)}
                  </p>
                </div>
                {/* Список ответов */}
                {isLoadingReplies ? (
                  <div className="text-center py-4">
                    <Loader2 className="h-5 w-5 animate-spin mx-auto" />
                  </div>
                ) : replies.length > 0 ? (
                  <div className="space-y-3">
                    {replies.map((reply) => (
                      <div key={reply.id} className="flex gap-3 pl-4 border-l-2 border-primary/20">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback className="bg-primary/10 text-primary text-xs">
                            {reply.author_name[0].toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <Link
                              to={`/users/${encodeURIComponent(reply.author_username || '')}`}
                              className="font-semibold text-sm hover:underline"
                            >
                              {reply.author_name}
                            </Link>
                            {reply.author_username && (
                              <Link to={`/users/${encodeURIComponent(reply.author_username)}`}>
                                <RainbowUsername username={reply.author_username} />
                              </Link>
                            )}
                            <span className="text-xs text-muted-foreground">· {formatTimeAgo(reply.created_at)}</span>
                            <div className="ml-auto -my-1">
                              <ReportBlockMenu
                                targetType="reply"
                                targetId={reply.id}
                                targetUserId={reply.user_id}
                                targetName={reply.author_name}
                                onBlocked={(id) => setReplies((prev) => prev.filter((r) => r.user_id !== id))}
                                onDeleted={removeReply}
                              />
                            </div>
                          </div>
                          <p className="text-sm whitespace-pre-wrap">
                            {renderContentWithMentionsAndLinks(reply.content)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-muted-foreground text-sm py-4">
                    No replies yet. Be the first!
                  </p>
                )}
              </CardContent>
              <div className="border-t p-4 sm:p-6 bg-background">
                <div className="flex gap-3 items-start">
                  <div className="flex-1">
                    <MentionInput
                      value={replyContent}
                      onChange={setReplyContent}
                      placeholder="Write a reply... Use @ to mention users"
                      maxLength={MAX_POST_LENGTH}
                      minHeight="160px"
                      className="border rounded-md p-3"
                    />
                    <p className="text-xs text-muted-foreground mt-2">
                      Tip: keep it friendly. Mentions (@) will notify users.
                    </p>
                  </div>
                  <Button
                    variant="pride"
                    size="sm"
                    onClick={handleSubmitReply}
                    disabled={!replyContent.trim() || isSubmittingReply}
                    className="h-10 px-4 mt-1"
                    aria-label="Send reply"
                  >
                    {isSubmittingReply ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Модальное окно цитирования (quote echo) */}
        {quotingPost && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-3 sm:p-6">
            <Card className="w-full max-w-3xl h-[85vh] overflow-hidden flex flex-col">
              <CardHeader className="flex-row items-center justify-between border-b pb-4">
                <CardTitle className="text-lg">Echo Post</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={closeQuoteModal}
                  aria-label="Close quote modal"
                >
                  <X className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {/* Оригинальный пост, который будет цитироваться */}
                <div className="p-4 rounded-lg bg-muted/50 border">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="font-semibold text-sm">{quotingPost.author_name}</span>
                    {quotingPost.author_username && <RainbowUsername username={quotingPost.author_username} />}
                  </div>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {renderContentWithMentionsAndLinks(quotingPost.content)}
                  </p>
                </div>
                {/* Поле ввода для комментария пользователя */}
                <div>
                  <MentionInput
                    value={quoteContent}
                    onChange={setQuoteContent}
                    placeholder="Add a comment... Use @ to mention users (optional)"
                    maxLength={MAX_POST_LENGTH}
                    minHeight="140px"
                    className="border rounded-md p-3"
                  />
                  <p className="text-xs text-muted-foreground mt-2">
                    You can mention other users with @
                  </p>
                </div>
              </CardContent>
              <div className="border-t p-4 sm:p-6 bg-background flex justify-end">
                <Button
                  variant="pride"
                  size="sm"
                  onClick={handleSubmitQuote}
                  disabled={isSubmittingQuote}
                  className="gap-2"
                  aria-label="Submit echo"
                >
                  {isSubmittingQuote ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Echo
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </Layout>
  );
};

// Вспомогательная функция для форматирования времени
const formatTimeAgo = (dateString: string) => {
  const diffMs = new Date().getTime() - new Date(dateString).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return 'now';
  if (diffMins < 60) return `${diffMins}m`;
  if (diffHours < 24) return `${diffHours}h`;
  return `${diffDays}d`;
};

export default UserProfilePage;
